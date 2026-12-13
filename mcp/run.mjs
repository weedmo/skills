import fs from 'node:fs';
import {invoke} from '../runtime/measurements.mjs';
console.log(JSON.stringify(invoke(process.argv[2], JSON.parse(fs.readFileSync(0,'utf8')))));
