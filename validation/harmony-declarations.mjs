import assert from 'node:assert/strict';
import { resolve, relative } from 'node:path';
import ts from 'typescript';

// Usage: node validation/harmony-declarations.mjs BASE_DIST CANDIDATE_DIST [t4|t5|t9|none]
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
  t5: {
    exports: { index: ['CardFace', 'CardShape', 'ShapeChoice', 'ShapeBundle'] },
    unions: { [contract + ':CardFace']: ['guitar-top3', 'guitar', 'ukulele'] },
    aliases: {
      [contract + ':Digit']: `type Digit = 1 | 2 | 3 | 4;`,
      [contract + ':CardShape']: `export type CardShape = {
        cardId: string;
        cardRevision: string;
        face: CardFace;
        cardSymbol: string;
        shapeHash: string;
        pitchHash: string;
        baseFret: number;
        strings: readonly { string: number; openMidi: number; fret: number | null; finger?: Digit }[];
        barres: readonly { fromString: number; toString: number; fret: number; finger: Digit }[];
      };`,
      [contract + ':ShapeChoice']: `export type ShapeChoice = {
        chord: string; concertKey: string; capo: number; shape: CardShape;
      };`,
      [contract + ':ShapeBundle']: `export type ShapeBundle = PartArrangement & {
        version: 1;
        songId: string;
        sourceHash: string;
        generatorHash: string;
        cardIndexHash: string;
        overridesHash: string;
        libraryVersion: string;
        overrides: readonly (ShapeChoice & { eventId: string; occurrence: number })[];
        songDefaults: readonly ShapeChoice[];
        approvedCards: readonly ShapeChoice[];
      };`,
    },
    optionalMembers: {
      [contract + ':Accompaniment']: { chordVoice: "'piano' | CardFace", shapes: 'ShapeBundle' },
      [contract + ':PartPlaybackEvent']: { gmSoundfont: 'string' },
      'lib/part-roles/rules.d.ts:Diagnostic': {
        missingShape: '{ chord: string; concertKey: string; capo: number; face: CardFace }',
      },
    },
  },
  t9: {
    exports: {}, unions: {}, optionalMembers: {},
    widened: {
      [contract + ':PartRoleBindings']: {
        visible: "F extends 'chords' ? boolean : false",
        print: "F extends 'chords' ? boolean : false",
      },
    },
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
  const foundAliases = new Set();
  const foundMembers = new Map();
  const foundWidened = new Set();

  function visitSymbol(symbol) {
    symbol = resolved(symbol);
    if (!symbol || seen.has(symbol)) return;
    seen.add(symbol);
    for (const original of symbol.declarations ?? []) {
      const file = original.getSourceFile();
      if (!file.fileName.startsWith(dist + '/')) continue;
      const key = relative(dist, file.fileName) + ':' + symbol.name;
      function visit(node) {
        if (ts.isIdentifier(node)) visitSymbol(checker.getSymbolAtLocation(node));
        ts.forEachChild(node, visit);
      }

      const alias = allowed.aliases?.[key];
      if (alias) {
        const expected = ts.createSourceFile('expected.ts', alias, ts.ScriptTarget.Latest);
        assert.equal(printer.printNode(ts.EmitHint.Unspecified, original, file),
          printer.printNode(ts.EmitHint.Unspecified, expected.statements[0], expected), key);
        foundAliases.add(key);
        function visitTypeReference(node) {
          if (ts.isTypeReferenceNode(node)) visitSymbol(checker.getSymbolAtLocation(node.typeName));
          ts.forEachChild(node, visitTypeReference);
        }
        ts.forEachChild(original, visitTypeReference);
        continue;
      }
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
          const compactType = node => {
            const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, node);
            const tokens = [];
            for (let token; (token = scanner.scan()) !== ts.SyntaxKind.EndOfFileToken;) {
              const value = scanner.getTokenText();
              if (value !== ';' || !scanner.getText().slice(scanner.getTextPos()).trimStart().startsWith('}')) tokens.push(value);
            }
            return tokens.join(' ');
          };
          assert.equal(compactType(member.type.getText(file)), compactType(optionalMembers[name]), key + '.' + name);
          found[name] = optionalMembers[name];
          return false;
        });
        foundMembers.set(key, found);
        declaration = ts.factory.updateTypeAliasDeclaration(original, original.modifiers, original.name, original.typeParameters,
          ts.factory.updateTypeLiteralNode(original.type, members));
      }
      const widened = allowed.widened?.[contract + ':PartRoleBindings'];
      let normalized = declaration;
      if (widened && relative(dist, file.fileName) === contract) {
        const transform = ts.transform(declaration, [context => root => {
          const visit = node => {
            if (ts.isPropertySignature(node) && node.questionToken && node.name && node.type
              && Object.hasOwn(widened, node.name.getText(file))) {
              let parent = node.parent;
              while (parent && !ts.isTypeAliasDeclaration(parent)) parent = parent.parent;
              if (parent?.name.text === 'PartRoleBindings') {
                const member = node.name.getText(file);
                assert.equal(node.type.getText(file), widened[member], key + '.' + member);
                foundWidened.add(member);
                return context.factory.updatePropertySignature(node, node.modifiers, node.name,
                  node.questionToken, context.factory.createLiteralTypeNode(context.factory.createFalse()));
              }
            }
            return ts.visitEachChild(node, visit, context);
          };
          return ts.visitNode(root, visit);
        }]);
        normalized = transform.transformed[0];
        transform.dispose();
      }
      const printed = printer.printNode(ts.EmitHint.Unspecified, normalized, file);
      declarations.set(key, [...(declarations.get(key) ?? []), printed]);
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
  assert.deepEqual([...foundAliases].sort(), Object.keys(allowed.aliases ?? {}).sort());
  assert.deepEqual([...foundUnions].sort(), Object.keys(allowed.unions).sort());
  assert.deepEqual(Object.fromEntries(foundMembers), allowed.optionalMembers);
  assert.deepEqual([...foundWidened].sort(), Object.keys(allowed.widened?.[contract + ':PartRoleBindings'] ?? {}).sort());
  return { exports, declarations };
}

const base = surface(baseArg);
const candidate = surface(candidateArg, allowlists[task]);
assert.deepEqual(candidate.exports, base.exports);
assert.deepEqual(candidate.declarations, base.declarations);
console.log('Public declarations match in both directions with allowlist ' + task + '.',
  Object.fromEntries(Object.entries(base.exports).map(([entry, names]) => [entry, names.length])), base.declarations.size + ' reachable declarations.');
