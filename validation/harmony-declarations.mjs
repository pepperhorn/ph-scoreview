import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import ts from 'typescript';

// Usage: node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST [t4|none]
// Select the task's additions. With `none`, compare every declaration, including any earlier task's additions.
const [, , baseArg, candidateArg, task = 't4'] = process.argv;
assert.ok(baseArg && candidateArg, 'Pass the dispatch and candidate declaration directories');
const entryPoints = ['index', 'audio', 'instruments'];
const contract = 'lib/part-roles/contract.d.ts';
const allowlists = {
  t4: {
    exports: { index: ['AccompanimentProfile'] },
    unions: {
      [contract + ':AccompanimentProfile']: [
        'piano', 'guitar', 'bassguitar', 'ukulele', 'violin', 'cello',
        'flute', 'clarinet', 'alto-saxophone', 'tenor-saxophone', 'trumpet', 'trombone',
      ],
    },
    optionalMembers: { [contract + ':Accompaniment']: { profile: 'AccompanimentProfile', rangeLevel: 'RangeLevel' } },
  },
  none: { exports: {}, unions: {}, optionalMembers: {} },
};
assert.ok(Object.hasOwn(allowlists, task), 'Unknown declaration allowlist: ' + task);

function surface(directory, allowed = allowlists.none) {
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
  const foundUnions = new Set();
  const foundMembers = new Map();

  function visitSymbol(symbol) {
    symbol = resolved(symbol);
    if (!symbol || seen.has(symbol)) return;
    seen.add(symbol);
    for (const original of symbol.declarations ?? []) {
      const file = original.getSourceFile();
      if (!file.fileName.startsWith(dist + '/')) continue;
      const key = relative(dist, file.fileName) + ':' + symbol.name;
      let declaration = original;
      const union = allowed.unions[key];
      if (union) {
        assert.ok(ts.isTypeAliasDeclaration(original) && ts.isUnionTypeNode(original.type), key);
        assert.deepEqual(original.type.types.map(type => type.literal.text).sort(), [...union].sort(), key);
        foundUnions.add(key);
        continue;
      }
      const optionalMembers = allowed.optionalMembers[key];
      if (optionalMembers) {
        assert.ok(ts.isTypeAliasDeclaration(original) && ts.isTypeLiteralNode(original.type), key);
        const found = {};
        const members = original.type.members.filter(member => {
          const name = member.name?.getText(file);
          if (!Object.hasOwn(optionalMembers, name)) return true;
          assert.ok(ts.isPropertySignature(member) && member.questionToken, key + '.' + name + ' is optional');
          found[name] = member.type.getText(file);
          return false;
        });
        foundMembers.set(key, found);
        declaration = ts.factory.updateTypeAliasDeclaration(original, original.modifiers, original.name, original.typeParameters,
          ts.factory.updateTypeLiteralNode(original.type, members));
      }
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
    const entry = entryPoints[index];
    const additions = allowed.exports[entry] ?? [];
    for (const addition of additions) assert.ok(names.includes(addition), entry + ' is missing ' + addition);
    exports[entry] = names.filter(name => !additions.includes(name));
    for (const symbol of symbols) visitSymbol(symbol);
  }
  assert.deepEqual([...foundUnions].sort(), Object.keys(allowed.unions).sort());
  assert.deepEqual(Object.fromEntries(foundMembers), allowed.optionalMembers);
  return { exports, declarations };
}

const base = surface(baseArg);
const candidate = surface(candidateArg, allowlists[task]);
assert.deepEqual(candidate.exports, base.exports);
assert.deepEqual(candidate.declarations, base.declarations);
console.log('Public declarations match in both directions with allowlist ' + task + '.',
  Object.fromEntries(Object.entries(base.exports).map(([entry, names]) => [entry, names.length])), base.declarations.size + ' reachable declarations.');
