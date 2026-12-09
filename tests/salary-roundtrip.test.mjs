import test from 'node:test';
import assert from 'node:assert/strict';
import {encryptSalary,decryptSalary} from '../lib/crypto.ts';
test('salary round trip and authenticated tamper rejection',()=>{const previous=process.env.SALARY_ENCRYPTION_KEY;process.env.SALARY_ENCRYPTION_KEY='ab'.repeat(32);try{for(const value of [0,12345.67,10000000]){const cipher=encryptSalary(value);assert.equal(decryptSalary(cipher),value);const parts=cipher.split(':');parts[2]=(parts[2][0]==='a'?'b':'a')+parts[2].slice(1);assert.throws(()=>decryptSalary(parts.join(':')));}assert.throws(()=>decryptSalary('invalid'));}finally{if(previous===undefined)delete process.env.SALARY_ENCRYPTION_KEY;else process.env.SALARY_ENCRYPTION_KEY=previous;}});
