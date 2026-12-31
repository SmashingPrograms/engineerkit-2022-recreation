"use client"
import Link from "next/link"
import {usePathname} from "next/navigation"
import {useState,useRef,useEffect} from "react"
import {Search,X,Menu,LogOut,ArrowUpRight} from "lucide-react"
import {type Summary,pathFor} from "@/lib/model"
import {logout} from "./actions"

export default function Header({modules,name}:{modules:Summary[],name?:string}){
 const path=usePathname()
 const dialog=useRef<HTMLDialogElement>(null)
 const [q,query]=useState("")
 const [menu,toggle]=useState(false)
 const [profile,account]=useState(false)
 const close=()=>{toggle(false);account(false);dialog.current?.close()}
 useEffect(()=>{
 function key(e:KeyboardEvent){
 if((e.metaKey||e.ctrlKey)&&e.key==="k"){e.preventDefault();dialog.current?.showModal()}
 if(e.key==="Escape")close()
 }
 document.addEventListener("keydown",key)
 return ()=>document.removeEventListener("keydown",key)
 },[])
 const items=modules.flatMap(m=>[{title:m.name,detail:"Module",href:"/modules/"+m.id},...m.lessons.map(l=>({title:l.topic,detail:l.exercise,href:pathFor(l.id)}))])
 return <header><div className="container top row">
 <Link className="brand" href="/" onClick={close}><img src="/book.svg" alt="" width="37" height="37"/>EngineerKit 2022</Link>
 <nav className={menu?"open":""}>{[["/","Home"],["/overview","Overview"],["/exercises","Exercises"],["/progress","My progress"]].map(([href,label])=><Link key={href} onClick={close} href={href} aria-current={path===href?"page":undefined}>{label}</Link>)}</nav>
 <div className="actions">
 <button className="searchButton" aria-label="Search curriculum" onClick={()=>{close();query("");dialog.current?.showModal()}}><Search size={18}/><span>Search</span><kbd>⌘ K</kbd></button>
 {name?<div className="account"><button className="avatar" aria-label="Account" onClick={()=>account(!profile)}>{name.charAt(0)}</button>{profile&&<form action={logout} className="popover"><strong>{name}</strong><Link href="/accounts" onClick={close} style={{display:"block",marginTop:12}}>Accounts</Link><button onClick={()=>setTimeout(close,50)}><LogOut size={16}/>Sign out</button></form>}</div>:<Link className="loginButton" onClick={close} href={"/login?next="+encodeURIComponent(path==="/login"?"/":path)}>Sign in</Link>}
 <button className="hamburger" aria-label="Navigation" onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button></div>
 <dialog ref={dialog} onClick={e=>{if(e.target===dialog.current)close()}} aria-label="Search curriculum">
 <div className="searchbox"><div className="row"><Search/><input autoFocus placeholder="Search modules, topics and exercises" value={q} onChange={e=>query(e.target.value)}/><button onClick={close} aria-label="Close"><X/></button></div>
 {items.filter(i=>(i.title+" "+i.detail).toLowerCase().includes(q.trim().toLowerCase())).map(i=><Link className="result" key={i.href} href={i.href} onClick={close}>{i.title}<small>{i.detail}</small><ArrowUpRight size={17}/></Link>)}
 <p className="empty">No results. Try another search.</p></div></dialog>
 </div></header>
}
