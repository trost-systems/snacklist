import process from 'node:process';
import { pathToFileURL } from 'node:url';

// The Node 22 builds used by studio contributors can predate import.meta.main.
export function isMain(file) {
  return Boolean(process.argv[1]) && file === pathToFileURL(process.argv[1]).href;
}
