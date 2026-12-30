import {progress,summaries} from "@/lib/session"
import {original,md} from "@/lib/content"
import Catalog from "./catalog"
import {ArrowRight,ArrowUpRight} from "lucide-react"
import Link from "next/link"
import {pathFor} from "@/lib/model"

export default async function Home(){
 const modules=summaries(), state=await progress()
 const readme=original("README.md")
 const lessons=modules.flatMap(m=>m.lessons)
 const next=Object.keys(state).find(k=>state[k]==="started")||lessons.find(l=>state[l.id]!=="completed")?.id
 return <>
 <section className="hero">
 <div><span className="eyebrow"><i/>2022 Cohort</span>
 <h1>EngineerKit</h1>
 <p>This app aims to recreate the EngineerKit experience of the late 2022 cohort as closely as possible. Work through the original lessons, exercises, and reflection questions at your own pace.</p>
 <div className="heroActions"><Link className="primary" href={next?pathFor(next):"/progress"}>{!next?"View progress":Object.keys(state).length?"Continue learning":"Start learning"} <ArrowRight size={19}/></Link>
 <a className="mapLink" href={readme.match(/href="([^"]+)"/)![1]} target="_blank" rel="noreferrer">Open learning map <ArrowUpRight size={18}/></a></div></div>
 <img className="studio" src="/studio.svg" alt="Retro blue computer with a code symbol, coffee mug and plant"/>
 </section>
 <Catalog modules={modules} state={state}/>
 <section className="prose contribution">
 <details><summary>Original README and contributing guide</summary>
 <div dangerouslySetInnerHTML={{__html:md(readme.replace(/https:\/\/user-images[^"]+png/,"/original/map.png").replace("overview/README.md","/overview").replaceAll("](modules/","](/modules/").replaceAll(".md)",")").replace("](/modules/)","](/#modules)").replace("](exercises/)","](/exercises)").replace("https://github.com/engineerkit/engineerkit/blob/main/LICENSE","/license"))}}/>
 </details></section></>
}
