import {login} from "../actions"
import {db} from "@/lib/database"
export default async function Login({searchParams}:{searchParams:Promise<{next?:string,error?:string}>}){
 const query=await searchParams
 const ready=!!db().prepare("SELECT id FROM users LIMIT 1").get()
 return <form action={login} className="signin panel"><img src="/book.svg" alt="" width="50"/><h1>Sign in</h1>
 <p>Save answers, submit work and track your progress.</p>
 {!ready&&<p>First setup required. Run <code>npm run seed</code> in the project folder, then reload.</p>}
 <input type="hidden" name="next" value={query.next||"/"}/>
 <label>Username<input name="name" autoComplete="username" required/></label>
 <label>Password<input type="password" name="password" autoComplete="current-password" required/></label>
 {query.error&&<p role="alert">Incorrect username or password.</p>}
 <button className="primary" disabled={!ready}>Sign in</button></form>
}
