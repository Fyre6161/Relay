import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve('DRAFT_firestore.rules');
const finalRulesPath = path.resolve('firestore.rules');
const activeRulesPath = fs.existsSync(finalRulesPath) ? finalRulesPath : rulesPath;
const rulesSource = fs.readFileSync(activeRulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8'));

test('security rules enforce rules_version 2 and default deny safety net', () => {
  assert.match(rulesSource, /rules_version\s*=\s*'2';/);
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('security rules cover every Firestore collection in firebase-blueprint.json', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 10);
  const expectedMatchTokens = [
    'match /users/{userId}',
    'match /private/{docId}',
    'match /memberships/{projectId}',
    'match /invites/{joinCode}',
    'match /projects/{projectId}',
    'match /members/{memberId}',
    'match /channels/{channelId}',
    'match /messages/{messageId}',
    'match /replies/{replyId}',
    'match /tasks/{taskId}',
    'match /decisions/{decisionId}',
  ];
  for (const token of expectedMatchTokens) {
    assert.ok(rulesSource.includes(token), `Missing match block: ${token}`);
  }
});

test('Dirty Dozen guards: email_verified, hasOnly, terminal locking, and PII isolation', () => {
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesSource, /existing\(\)\.status != 'archived'/);
  assert.match(rulesSource, /existing\(\)\.status != 'superseded'/);
  assert.ok(!rulesSource.includes('allow list: if isSignedIn();'), 'No blanket list allowed');
  assert.ok(!rulesSource.includes('allow read: if true'), 'No public open read');
  assert.ok(!rulesSource.includes('allow write: if true'), 'No public open write');
});
