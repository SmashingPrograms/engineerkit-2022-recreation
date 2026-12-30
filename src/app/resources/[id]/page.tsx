import {md,original} from "@/lib/content"
import {notFound} from "next/navigation"
import {readdirSync} from "node:fs"
import Link from "next/link"
export default async function Resource({params}:{params:Promise<{id:string}>}){
 const {id}=await params
 if(!readdirSync("literal_old_repo/resources").includes(id+".md"))notFound()
 return <article className="reading prose"><Link href="/modules/product-life-cycle">← Product Life Cycle</Link><div dangerouslySetInnerHTML={{__html:md(original("resources/"+id+".md"))}}/></article>
}
