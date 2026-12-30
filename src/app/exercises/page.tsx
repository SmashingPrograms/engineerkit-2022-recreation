import Catalog from "../catalog"
import {progress,summaries} from "@/lib/session"
export default async function Exercises(){
 return <Catalog exercises modules={summaries()} state={await progress()}/>
}
