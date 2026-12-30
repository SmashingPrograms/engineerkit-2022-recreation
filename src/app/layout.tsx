import Link from "next/link"
import "@fontsource/poppins/latin-500.css"
import "@fontsource/poppins/latin-600.css"
import "@fontsource/poppins/latin-700.css"
import "@fontsource-variable/inter"
import "./globals.css"
import {current,summaries} from "@/lib/session"
import Header from "./header"

export const metadata={title:"EngineerKit • 2022 Cohort",description:"Study the original EngineerKit generalist software engineering curriculum."}
export const dynamic="force-dynamic"

export default async function Layout({children}:{children:React.ReactNode}){
 const user=await current()
 return <html lang="en"><body>
 <Header modules={summaries()} name={user?.name}/>
 <main className="container">{children}</main>
 <footer><div className="container row"><span>Adapted from <a href="https://github.com/engineerkit/engineerkit">EngineerKit</a> © 2021–2022 Enok Collective, LLC</span><Link href="/license">License · CC BY-NC 4.0</Link></div></footer>
 </body></html>
}
