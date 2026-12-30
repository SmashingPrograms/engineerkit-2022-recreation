"use client"
import {useState} from "react"
import {LayoutGrid,List,ChevronDown,ArrowRight,BookOpen,SquareTerminal,CheckCircle2,SlidersHorizontal} from "lucide-react"
import Link from "next/link"
import {type Summary,type Progress,pad,pathFor} from "@/lib/model"

export default function Catalog({modules,state,exercises=false}:{modules:Summary[],state:Progress,exercises?:boolean}){
 const [level,setLevel]=useState("All levels")
 const [list,setList]=useState(false)
 const [term,setTerm]=useState("")
 const [umbrella,setUmbrella]=useState(false)
 const filtered=modules.filter(m=>level==="All levels"||level===m.level).map(m=>({...m,lessons:m.lessons.filter(l=>!exercises||(!umbrella||l.umbrella)&&[m.name,l.topic,l.exercise].join(" ").toLowerCase().includes(term.trim().toLowerCase()))})).filter(m=>m.lessons.length)
 return <section id="modules">
 <div className="row toolbar"><h2>{exercises?"Exercises":"Modules"}<span>{exercises?filtered.flatMap(m=>m.lessons).length:filtered.length}</span></h2>
 <div className="actions">
 <label className="filter"><SlidersHorizontal size={16}/>{level}<ChevronDown size={16}/><select aria-label="Difficulty" value={level} onChange={e=>setLevel(e.target.value)}>{["All levels","Easy","Moderate","Hard"].map(l=><option key={l}>{l}</option>)}</select></label>
 {!exercises&&<div className="switch"><button aria-pressed={!list} aria-label="Grid view" onClick={()=>setList(false)}><LayoutGrid size={18}/></button><button aria-pressed={list} aria-label="List view" onClick={()=>setList(true)}><List size={20}/></button></div>}
 </div></div>
 {exercises?<><div className="row filters"><input type="search" placeholder="Find an exercise" value={term} onChange={e=>setTerm(e.target.value)}/><label><input type="checkbox" checked={umbrella} onChange={e=>setUmbrella(e.target.checked)}/> Umbrella project only</label></div>
 {filtered.length===0&&<p>No matching exercises.</p>}
 {filtered.map(m=><section key={m.id} className="group"><h3>{pad(m.number)} · {m.name}</h3>{m.lessons.map(l=><Link key={l.id} className="result" href={pathFor(l.id)+"#exercise"}>{state[l.id]==="completed"?<CheckCircle2/>:<SquareTerminal/>}{l.exercise}<small>{l.duration}</small><ArrowRight size={18}/></Link>)}</section>)}</>:
 <div className={list?"modules list":"modules"}>{filtered.map(m=>{
 const done=m.lessons.filter(l=>state[l.id]==="completed").length
 return <Link className="card" key={m.id} href={"/modules/"+m.id}>
 <div className="photo"><img src={"/original/"+m.id+".webp"} alt=""/><span className={"badge "+m.level}><i/>{m.level}</span></div>
 <div className="cardBody"><span className="kicker">Module {pad(m.number)}</span>
 <h3>{m.name}<ArrowRight size={21}/></h3>
 <div className="meta"><BookOpen/>5 lessons <b/> <SquareTerminal/>5 exercises{done>0&&<strong>{done}/5 done</strong>}</div>
 </div></Link>})}</div>}
 </section>
}
