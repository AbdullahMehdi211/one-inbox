const { PrismaClient } = require('@prisma/client');
const { lstat, readdir } = require('node:fs/promises');
const path = require('node:path');
require('dotenv').config();

function isSafeChild(root, candidate) {
  const normalizedRoot = path.resolve(root);
  const normalizedCandidate = path.resolve(candidate);
  return path.dirname(normalizedCandidate) === normalizedRoot;
}

async function reconcile({ prisma, root }) {
  const storageRoot = path.resolve(root);
  const records = await prisma.messageAttachment.findMany({ select: { id: true, storageKey: true } });
  let entries;
  try { entries = await readdir(storageRoot, { withFileTypes: true }); }
  catch (error) {
    if (error && error.code === 'ENOENT') entries = [];
    else throw new Error('Unable to inspect attachment storage');
  }
  const recordKeys = new Set();
  const missingAttachmentIds = [];
  let existingFiles = 0;

  for (const record of records) {
    const candidate = path.resolve(record.storageKey);
    if (!isSafeChild(storageRoot, candidate)) {
      missingAttachmentIds.push(record.id);
      continue;
    }
    recordKeys.add(candidate);
    try {
      const stat = await lstat(candidate);
      if (stat.isFile() && !stat.isSymbolicLink()) existingFiles += 1;
      else missingAttachmentIds.push(record.id);
    } catch (error) {
      if (error && error.code === 'ENOENT') missingAttachmentIds.push(record.id);
      else throw new Error('Unable to inspect attachment storage');
    }
  }

  const orphanedStorageIds = [];
  for (const entry of entries) {
    if (!entry.isFile() || entry.isSymbolicLink()) continue;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpe?g|txt)$/i.test(entry.name)) continue;
    const candidate = path.resolve(storageRoot, entry.name);
    if (!isSafeChild(storageRoot, candidate)) continue;
    if (!recordKeys.has(candidate)) orphanedStorageIds.push(entry.name);
  }

  return { recordsChecked: records.length, existingFiles, missingAttachmentIds, orphanedStorageIds, changesMade: false };
}

async function main(args = process.argv.slice(2)) {
  if (args.includes('--delete-orphans') || args.includes('--cleanup')) {
    console.error('Destructive cleanup is not supported by this command. No changes were made.');
    process.exitCode = 2;
    return;
  }
  const root = path.resolve(process.env.LOCAL_STORAGE_PATH || 'var/one-inbox-uploads');
  const prisma = new PrismaClient();
  try {
    console.log('Starting read-only attachment reconciliation.');
    const result = await reconcile({ prisma, root });
    console.log(JSON.stringify({ recordsChecked: result.recordsChecked, filesPresent: result.existingFiles, recordsWithMissingFiles: result.missingAttachmentIds.length, missingAttachmentIds: result.missingAttachmentIds, orphanedFiles: result.orphanedStorageIds.length, orphanedStorageIds: result.orphanedStorageIds, changesMade: false }, null, 2));
    console.log('Attachment reconciliation completed; no changes were made.');
  } catch {
    console.error('Attachment reconciliation failed due to a database or storage access error.');
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) void main();
module.exports = { isSafeChild, reconcile, main };
