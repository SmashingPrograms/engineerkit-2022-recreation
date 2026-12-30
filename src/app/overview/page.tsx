import {md,original} from "@/lib/content"
export default function Overview(){
 return <article className="reading prose" dangerouslySetInnerHTML={{__html:md(original("overview/README.md").replace("## Umbrella Project",'<h2 id="umbrella-project">Umbrella Project</h2>'))}}/>
}
