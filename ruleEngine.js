/**
 * Rule Engine – Tokenizer + Recursive Descent Parser + Evaluator
 * 
 * Supported operators: ==, !=, <, >, <=, >=, &&, ||
 * Supported functions: contains, startsWith, endsWith
 * Supports string literals ('...'), numbers, booleans, and variable references.
 */

// ── Tokenizer ──────────────────────────────────────────────
const TOKEN_TYPES = {
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  BOOLEAN: 'BOOLEAN',
  IDENTIFIER: 'IDENTIFIER',
  OPERATOR: 'OPERATOR',
  LPAREN: 'LPAREN',
  RPAREN: 'RPAREN',
  COMMA: 'COMMA',
  EOF: 'EOF'
};

function tokenize(expression) {
  const tokens = [];
  let i = 0;

  while (i < expression.length) {
    // Skip whitespace
    if (/\s/.test(expression[i])) {
      i++;
      continue;
    }

    // Two-character operators
    const twoChar = expression.substring(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||'].includes(twoChar)) {
      tokens.push({ type: TOKEN_TYPES.OPERATOR, value: twoChar });
      i += 2;
      continue;
    }

    // Single-character operators
    if (['<', '>'].includes(expression[i])) {
      tokens.push({ type: TOKEN_TYPES.OPERATOR, value: expression[i] });
      i++;
      continue;
    }

    // Parentheses
    if (expression[i] === '(') {
      tokens.push({ type: TOKEN_TYPES.LPAREN, value: '(' });
      i++;
      continue;
    }
    if (expression[i] === ')') {
      tokens.push({ type: TOKEN_TYPES.RPAREN, value: ')' });
      i++;
      continue;
    }

    // Comma
    if (expression[i] === ',') {
      tokens.push({ type: TOKEN_TYPES.COMMA, value: ',' });
      i++;
      continue;
    }

    // String literal (single or double quotes)
    if (expression[i] === "'" || expression[i] === '"') {
      const quote = expression[i];
      i++;
      let str = '';
      while (i < expression.length && expression[i] !== quote) {
        if (expression[i] === '\\') {
          i++;
          str += expression[i] || '';
        } else {
          str += expression[i];
        }
        i++;
      }
      i++; // skip closing quote
      tokens.push({ type: TOKEN_TYPES.STRING, value: str });
      continue;
    }

    // Numbers
    if (/[0-9]/.test(expression[i]) || (expression[i] === '-' && i + 1 < expression.length && /[0-9]/.test(expression[i + 1]))) {
      let num = '';
      if (expression[i] === '-') {
        num += '-';
        i++;
      }
      while (i < expression.length && /[0-9.]/.test(expression[i])) {
        num += expression[i];
        i++;
      }
      tokens.push({ type: TOKEN_TYPES.NUMBER, value: parseFloat(num) });
      continue;
    }

    // Identifiers (variable names, function names, booleans)
    if (/[a-zA-Z_]/.test(expression[i])) {
      let id = '';
      while (i < expression.length && /[a-zA-Z0-9_.]/.test(expression[i])) {
        id += expression[i];
        i++;
      }
      if (id === 'true' || id === 'false') {
        tokens.push({ type: TOKEN_TYPES.BOOLEAN, value: id === 'true' });
      } else if (['contains', 'startsWith', 'endsWith'].includes(id)) {
        tokens.push({ type: TOKEN_TYPES.OPERATOR, value: id });
      } else {
        tokens.push({ type: TOKEN_TYPES.IDENTIFIER, value: id });
      }
      continue;
    }

    throw new Error(`Unexpected character: ${expression[i]} at position ${i}`);
  }

  tokens.push({ type: TOKEN_TYPES.EOF, value: null });
  return tokens;
}

// ── Parser ─────────────────────────────────────────────────
class Parser {
  constructor(tokens, data) {
    this.tokens = tokens;
    this.data = data;
    this.pos = 0;
  }

  current() {
    return this.tokens[this.pos];
  }

  advance() {
    return this.tokens[this.pos++];
  }

  expect(type) {
    const tok = this.advance();
    if (tok.type !== type) {
      throw new Error(`Expected ${type} but got ${tok.type} (${tok.value})`);
    }
    return tok;
  }

  // Entry: OR expression
  parse() {
    const result = this.orExpr();
    if (this.current().type !== TOKEN_TYPES.EOF) {
      throw new Error(`Unexpected token: ${this.current().value}`);
    }
    return result;
  }

  // OR: and (|| and)*
  orExpr() {
    let left = this.andExpr();
    while (this.current().type === TOKEN_TYPES.OPERATOR && this.current().value === '||') {
      this.advance();
      const right = this.andExpr();
      left = left || right;
    }
    return left;
  }

  // AND: comparison (&& comparison)*
  andExpr() {
    let left = this.comparison();
    while (this.current().type === TOKEN_TYPES.OPERATOR && this.current().value === '&&') {
      this.advance();
      const right = this.comparison();
      left = left && right;
    }
    return left;
  }

  // COMPARISON: primary (op primary)
  comparison() {
    // Check for function calls: contains(a, b), startsWith(a, b), endsWith(a, b)
    if (this.current().type === TOKEN_TYPES.OPERATOR &&
        ['contains', 'startsWith', 'endsWith'].includes(this.current().value)) {
      return this.functionCall();
    }

    const left = this.primary();

    const op = this.current();
    if (op.type === TOKEN_TYPES.OPERATOR &&
        ['==', '!=', '<', '>', '<=', '>='].includes(op.value)) {
      this.advance();
      const right = this.primary();
      return this.applyOperator(op.value, left, right);
    }

    return left;
  }

  functionCall() {
    const funcName = this.advance().value;
    this.expect(TOKEN_TYPES.LPAREN);
    const arg1 = this.primary();
    this.expect(TOKEN_TYPES.COMMA);
    const arg2 = this.primary();
    this.expect(TOKEN_TYPES.RPAREN);

    const str = String(arg1);
    const search = String(arg2);

    switch (funcName) {
      case 'contains': return str.includes(search);
      case 'startsWith': return str.startsWith(search);
      case 'endsWith': return str.endsWith(search);
      default: throw new Error(`Unknown function: ${funcName}`);
    }
  }

  primary() {
    const tok = this.current();

    // Parenthesized expression
    if (tok.type === TOKEN_TYPES.LPAREN) {
      this.advance();
      const result = this.orExpr();
      this.expect(TOKEN_TYPES.RPAREN);
      return result;
    }

    // Literal values
    if (tok.type === TOKEN_TYPES.NUMBER) {
      this.advance();
      return tok.value;
    }
    if (tok.type === TOKEN_TYPES.STRING) {
      this.advance();
      return tok.value;
    }
    if (tok.type === TOKEN_TYPES.BOOLEAN) {
      this.advance();
      return tok.value;
    }

    // Variable reference (resolve from data)
    if (tok.type === TOKEN_TYPES.IDENTIFIER) {
      this.advance();
      return this.resolveVariable(tok.value);
    }

    throw new Error(`Unexpected token: ${tok.type} (${tok.value})`);
  }

  resolveVariable(name) {
    // Support dot notation: a.b.c
    const parts = name.split('.');
    let value = this.data;
    for (const part of parts) {
      if (value === undefined || value === null) return undefined;
      value = value[part];
    }
    return value;
  }

  applyOperator(op, left, right) {
    switch (op) {
      case '==': return left == right;
      case '!=': return left != right;
      case '<': return left < right;
      case '>': return left > right;
      case '<=': return left <= right;
      case '>=': return left >= right;
      default: throw new Error(`Unknown operator: ${op}`);
    }
  }
}

// ── Public API ─────────────────────────────────────────────
function evaluateCondition(condition, data) {
  if (!condition || condition.trim() === '') {
    throw new Error('Empty condition');
  }
  if (condition.trim() === 'DEFAULT') {
    return true;
  }
  const tokens = tokenize(condition);
  const parser = new Parser(tokens, data);
  return Boolean(parser.parse());
}

module.exports = { evaluateCondition, tokenize };
