import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
export function encryptSalary(salary:number){const raw=process.env.SALARY_ENCRYPTION_KEY;if(!raw||!/^[a-fA-F0-9]{64}$/.test(raw))throw new Error('Encryption key unavailable');const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',Buffer.from(raw,'hex'),iv);const encrypted=Buffer.concat([cipher.update(String(salary),'utf8'),cipher.final()]);return ['v1',iv.toString('hex'),cipher.getAuthTag().toString('hex'),encrypted.toString('hex')].join(':')}
export function decryptSalary(value:string):number {
 const raw=process.env.SALARY_ENCRYPTION_KEY;
 if(!raw||!/^[a-fA-F0-9]{64}$/.test(raw))throw Error('Encryption key unavailable');
 const match=/^v1:([a-f0-9]{24}):([a-f0-9]{32}):([a-f0-9]{2,64})$/.exec(value);
 if(!match||match[3].length%2)throw Error('Invalid ciphertext');
 const decipher=createDecipheriv('aes-256-gcm',Buffer.from(raw,'hex'),Buffer.from(match[1],'hex'));
 decipher.setAuthTag(Buffer.from(match[2],'hex'));
 const plain=Buffer.concat([decipher.update(Buffer.from(match[3],'hex')),decipher.final()]).toString('utf8');
 const salary=Number(plain);
 if(!plain||!Number.isFinite(salary)||salary<0||salary>10000000)throw Error('Invalid salary');
 return salary;
}
