/** Extract authored marketplace UI copy without reading any customer data. */
import ts from 'typescript';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const keys = new Set();
const add = node => {
  if (!node) return;
  if (ts.isStringLiteralLike(node) && /[a-z]/i.test(node.text)) keys.add(node.text);
  if (ts.isArrayLiteralExpression(node)) node.elements.forEach(add);
};
function visit(node, file) {
  if (ts.isPropertyAssignment(node) && node.name.getText() === 'en') add(node.initializer);
  if (ts.isCallExpression(node) && ['D', 't', 'copyFor'].includes(node.expression.getText())) {
    add(node.arguments[node.expression.getText() === 'copyFor' ? 1 : 0]);
  }
  if (ts.isConditionalExpression(node) && /===\s*'es'/.test(node.condition.getText())) add(node.whenFalse);
  if (file === 'marketplace-checkout.tsx' && ts.isArrayLiteralExpression(node) && [2,3].includes(node.elements.length) && node.elements.every(ts.isStringLiteralLike)) {
    add(node.elements[node.elements.length - 2]);
  }
  if (ts.isJsxText(node) && /[A-Za-z]/.test(node.text.trim())) keys.add(node.text.trim());
  ts.forEachChild(node, child => visit(child, file));
}
for (const dir of ['lib/media-network', 'components/media-network', 'components/media-network/landing']) {
  for (const file of readdirSync(dir).filter(name => /\.tsx?$/.test(name) && !name.includes('.test.') && !/^(admin-console|inventory-manager)/.test(name))) {
    const path = join(dir, file);
    visit(ts.createSourceFile(file, readFileSync(path,'utf8'), ts.ScriptTarget.Latest, true), file);
  }
}
process.stdout.write(JSON.stringify([...keys].sort()));
