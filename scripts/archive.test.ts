import {test} from "node:test"
import assert from "node:assert/strict"
import {existsSync} from "node:fs"
import {parseArchive} from "../src/lib/content"
import {curriculum,open,seed,verify} from "../src/lib/database"

test("entire curriculum, including unlinked activities and disclosure prompts",()=>{
 const modules=parseArchive()
 assert.equal(modules.length,15)
 for(const m of modules){
 assert.equal(m.lessons.length,5)
 assert.ok(existsSync("public/original/"+m.id+".webp"))
 }
 const lessons=modules.flatMap(m=>m.lessons)
 assert.equal(new Set(lessons.map(l=>l.id)).size,75)
 assert.equal(lessons.filter(l=>l.umbrella).length,23)
 const prompts=lessons.flatMap(l=>l.prompts)
 for(const [kind,count] of Object.entries({question:210,reflection:335,outcome:284,resource:493,embedded:96,activity:23})){
 assert.equal(prompts.filter(p=>p.kind===kind).length,count,kind)
 }
 assert.equal(prompts.filter(p=>p.id.startsWith("pmf-questionnaire/question/")&&p.hint).length,14)
 for(const l of lessons){
 assert.ok(l.intro&&l.steps&&l.overview&&l.exercise,l.id)
 assert.ok(l.prompts.some(p=>p.kind==="reflection"),l.id)
 }
})
test("repeated seeds preserve user answers, progress and password",()=>{
 const conn=open(":memory:")
 seed(conn)
 const admin=conn.prepare("SELECT * FROM users WHERE name='Admin'").get()!
 assert.ok(verify(process.env.EK_ADMIN_PASSWORD||"Admin123",String(admin.password)))
 assert.ok(!verify("wrong-password",String(admin.password)))
 conn.prepare("INSERT INTO answers VALUES(?,?,?)").run(admin.id,"sushi-night/question/1","Test")
 conn.prepare("INSERT INTO progress VALUES(?,?,?,?)").run(admin.id,"sushi-night","completed",Date.now())
 seed(conn)
 const lessons=curriculum(conn).flatMap(m=>m.lessons)
 assert.equal(lessons.length,75)
 for(const lesson of lessons) for(const prompt of lesson.prompts) assert.equal(Object.getPrototypeOf(prompt),Object.prototype)
 assert.equal(conn.prepare("SELECT value FROM answers").get()?.value,"Test")
 assert.equal(conn.prepare("SELECT status FROM progress").get()?.status,"completed")
 assert.equal(conn.prepare("SELECT password FROM users").get()?.password,admin.password)
 conn.close()
})
