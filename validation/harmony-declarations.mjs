import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import ts from 'typescript';

const [, , baseArg, candidateArg] = process.argv;
assert.ok(baseArg && candidateArg, 'Pass the dispatch and candidate declaration directories');
const entryPoints = ['index', 'audio', 'instruments'];
const profiles = ['piano', 'guitar', 'bassguitar', 'ukulele', 'violin', 'cello',
  'flute', 'clarinet', 'alto-saxophone', 'tenor-saxophone', 'trumpet', 'trombone'].sort();

function surface(directory, candidate) {
  const dist = resolve(directory);
  const entries = entryPoints.map(name => resolve(dist, name + '.d.ts'));
  const program = ts.createProgram(entries, {
    strict: true, skipLibCheck: true, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')), []);
  const checker = program.getTypeChecker();
  const printer = ts.createPrinter({ removeComments: true });
  const seen = new Set();
  const declarations = new Map();
  const exports = {};
  const resolved = symbol => symbol && (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
  const added = new Map();

  function visitSymbol(symbol) {
    symbol = resolved(symbol);
    if (!symbol || seen.has(symbol)) return;
    seen.add(symbol);
    for (const original of symbol.declarations ?? []) {
      const file = original.getSourceFile();
      if (!file.fileName.startsWith(dist + '/')) continue;
      let declaration = original;
      if (candidate && relative(dist, file.fileName) === 'lib/part-roles/contract.d.ts') {
        if (symbol.name === 'AccompanimentProfile') {
          assert.ok(ts.isTypeAliasDeclaration(original) && ts.isUnionTypeNode(original.type));
          assert.deepEqual(original.type.types.map(type => type.literal.text).sort(), profiles);
          continue;
        }
        if (symbol.name === 'Accompaniment') {
          assert.ok(ts.isTypeAliasDeclaration(original) && ts.isTypeLiteralNode(original.type));
          const members = original.type.members.filter(member => {
            const name = member.name?.getText(file);
            if (name !== 'profile' && name !== 'rangeLevel') return true;
            assert.ok(ts.isPropertySignature(member) && member.questionToken, name + ' is optional');
            added.set(name, member.type.getText(file));
            return false;
          });
          declaration = ts.factory.updateTypeAliasDeclaration(original, original.modifiers, original.name, original.typeParameters,
            ts.factory.updateTypeLiteralNode(original.type, members));
        }
      }
      const key = relative(dist, file.fileName) + ':' + symbol.name;
      const printed = printer.printNode(ts.EmitHint.Unspecified, declaration, file);
      declarations.set(key, [...(declarations.get(key) ?? []), printed]);
      function visit(node) {
        if (ts.isIdentifier(node)) visitSymbol(checker.getSymbolAtLocation(node));
        ts.forEachChild(node, visit);
      }
      ts.forEachChild(declaration, visit);
    }
  }

  for (const [index, file] of entries.entries()) {
    const source = program.getSourceFile(file);
    assert.ok(source, 'Missing ' + file);
    const symbols = checker.getExportsOfModule(checker.getSymbolAtLocation(source));
    const names = symbols.map(symbol => symbol.name).sort();
    const allowProfile = candidate && index === 0;
    assert.equal(names.includes('AccompanimentProfile'), allowProfile);
    exports[entryPoints[index]] = names.filter(name => name !== 'AccompanimentProfile');
    for (const symbol of symbols) visitSymbol(symbol);
  }
  if (candidate) assert.deepEqual(Object.fromEntries(added), { profile: 'AccompanimentProfile', rangeLevel: 'RangeLevel' });
  return { exports, declarations };
}

const base = surface(baseArg, false);
const candidate = surface(candidateArg, true);
assert.deepEqual(candidate.exports, base.exports);
assert.deepEqual(candidate.declarations, base.declarations);
console.log('Public declarations match in both directions after the three allowlisted additions.',
  Object.fromEntries(Object.entries(base.exports).map(([entry, names]) => [entry, names.length])), base.declarations.size + ' reachable declarations.');
