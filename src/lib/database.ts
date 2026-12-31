import { DatabaseSync } from "node:sqlite"
import { mkdirSync } from "node:fs"
import { randomBytes,scryptSync,timingSafeEqual } from "node:crypto"
import {dirname} from "node:path"
import {parseArchive} from "./content"
import type { Module } from "./model"

export function open(file:string){
 if(file!==":memory:")mkdirSync(dirname(file),{recursive:true,mode:0o700})
 const db=new DatabaseSync(file)
 db.exec(`
 PRAGMA foreign_keys=ON;
 PRAGMA busy_timeout=5000;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE, password TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS github_accounts(user INTEGER PRIMARY KEY REFERENCES users(id), github INTEGER NOT NULL, login TEXT NOT NULL, token TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS github_repos(user INTEGER REFERENCES users(id), github INTEGER, module TEXT REFERENCES modules(id), repo INTEGER NOT NULL, auto INTEGER DEFAULT 0, hashes TEXT DEFAULT '{}', head TEXT, status TEXT, PRIMARY KEY(user,github,module));
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER REFERENCES users(id), expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS modules(id TEXT PRIMARY KEY, position INTEGER, info TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS lessons(id TEXT PRIMARY KEY,module TEXT REFERENCES modules(id),position INTEGER,info TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS prompts(id TEXT PRIMARY KEY,lesson TEXT REFERENCES lessons(id),position INTEGER,kind TEXT,html TEXT,hint TEXT);
 CREATE TABLE IF NOT EXISTS answers(user INTEGER REFERENCES users(id),prompt TEXT REFERENCES prompts(id),value TEXT NOT NULL, PRIMARY KEY(user,prompt));
 CREATE TABLE IF NOT EXISTS progress(user INTEGER REFERENCES users(id),lesson TEXT REFERENCES lessons(id),status TEXT, updated INTEGER, PRIMARY KEY(user,lesson));
 CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,user INTEGER REFERENCES users(id),lesson TEXT REFERENCES lessons(id),name TEXT,bytes BLOB);
 `)
 return db
}
let connection:DatabaseSync
export const db=()=>connection??=open(process.env.EK_DB||".data/engineerkit.sqlite")
export function transaction(conn:DatabaseSync,fn:()=>void){
 conn.exec("BEGIN IMMEDIATE")
 try{fn();conn.exec("COMMIT")}catch(e){conn.exec("ROLLBACK");throw e}
}
export function verify(password:string,stored:string){
 const [salt,hash]=stored.split(".")
 return timingSafeEqual(scryptSync(password,salt,64),Buffer.from(hash,"hex"))
}
export function seed(conn:DatabaseSync){
 const modules=parseArchive()
 if(modules.length!==15||modules.some(m=>m.lessons.length!==5))throw Error("Incomplete archive")
 const salt=randomBytes(16).toString("hex")
 const hash=scryptSync(process.env.EK_ADMIN_PASSWORD||"Admin123",salt,64).toString("hex")
 transaction(conn,()=>{
 conn.prepare("INSERT OR IGNORE INTO users(name,password) VALUES('Admin',?)").run(salt+"."+hash)
 const upModule=conn.prepare("INSERT INTO modules VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET position=excluded.position, info=excluded.info")
 const upLesson=conn.prepare("INSERT INTO lessons VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET position=excluded.position, info=excluded.info")
 const upPrompt=conn.prepare("INSERT INTO prompts VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET html=excluded.html,hint=excluded.hint,position=excluded.position")
 for(const {lessons,...m} of modules){
 upModule.run(m.id,m.number,JSON.stringify(m))
 lessons.forEach(({prompts,...l},i)=>{
 upLesson.run(l.id,m.id,i,JSON.stringify(l))
 prompts.forEach((p,j)=>upPrompt.run(p.id,l.id,j,p.kind,p.html,p.hint??null))
 })
 }
 })
 return modules
}

let preview:Module[]|undefined
export function curriculum(conn=db()):Module[]{
 const list=conn.prepare("SELECT * FROM modules ORDER BY position").all()
 if(!list.length)return preview??=parseArchive()
 const lessons=conn.prepare("SELECT * FROM lessons ORDER BY position").all()
 const prompts=conn.prepare("SELECT id,lesson,kind,html,hint FROM prompts ORDER BY position").all()
 // SQLite returns null-prototype rows. React requires plain objects at the client boundary.
 const groups=Object.groupBy(prompts.map(row=>({...row})),p=>String(p.lesson))
 return list.map(m=>({...JSON.parse(String(m.info)),lessons:lessons.filter(l=>l.module===m.id).map(l=>({...JSON.parse(String(l.info)),prompts:groups[String(l.id)]||[]}))}))
}
