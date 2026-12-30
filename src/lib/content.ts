import {readFileSync} from 'node:fs'
import {marked} from "marked"
import sanitize from "sanitize-html"
import type {Kind, Lesson, Module, Prompt} from "./model"

export const original=(file:string)=>readFileSync("literal_old_repo/"+file,"utf8").replaceAll("\r","")

export function md(text:string){
 const raw=marked.parse(text.trim().replace(/\.\.\/resources\/(.+?)\.md/g,"/resources/$1")
 .replace(/https:\/\/user-images\.githubusercontent\.com\/894178\//g,"/original/")
 .replace(/src="(empathy-map|login-wireframe)\.png"/g,'src="/original/$1.png"')
 .replaceAll("../exercises/umbrella.svg","/original/umbrella.svg"),{async:false,gfm:true})
 return sanitize(raw,{
  allowedTags:[...sanitize.defaults.allowedTags,"img","details","summary"],
  allowedAttributes:{h2:["id"],img:["src","alt","width"],a:["href","target","rel"],code:["class"]},
  transformTags:{a:(_,attrs)=>({tagName:"a", attribs:attrs.href?.startsWith("http")?{...attrs,target:"_blank",rel:"noopener noreferrer"}:attrs})}
 })
}

function lesson(moduleId:string,chunk:string):Lesson {
 const [topic, ...lines]=chunk.trim().split("\n")
 const [intro,...areas]=lines.join("\n").split(/^\s*#### /m)
 const match=chunk.match(/\(\.\.\/exercises\/([\w-]+)\/([\w-]+)\.md\)/)
 if(!match||match[1]!==moduleId) throw Error("Missing exercise for "+topic)
 const id=match[2]
 const file=original("exercises/"+moduleId+"/"+id+".md")
 const prompts:Prompt[]=[]
 const add=(kind:Kind,body:string,hint?:string)=>{
  const index=prompts.filter(p=>p.kind===kind).length+1
  prompts.push({kind,id:id+"/"+kind+"/"+index,html:md(body),hint:hint?md(hint):undefined})
 }
 for(const part of areas){
  const [heading,...items]=part.split("\n")
  for(const line of items){
   if(!/^\s*\* /.test(line)||line.includes("../exercises/"))continue
   const item=line.trim().slice(2)
   if(heading.includes("Learning Outcomes"))add("outcome",item)
   else if(heading.includes("Resources"))add("resource",item,heading.trim()!=="Resources"?heading:undefined)
   else add("activity",item)
  }
 }
 const sections:Record<string,string>={}
 for(const block of file.split(/^## /m).slice(1)){
  const [title,...rest]=block.split("\n")
  sections[title.trim()]=rest.join("\n").trim()
 }
 const questions=sections.Questions||""
 if(questions.includes("<summary>")){
  for(const [,body,hint] of questions.matchAll(/<summary>(.*?)<\/summary>([\s\S]*?)<\/details>/g))add("question",body,hint)
 }else{
  for(const [,body] of questions.matchAll(/^\s*[-*] (.+)$/gm))add("question",body)
 }
 for(const [,body] of sections.Reflection.matchAll(/^\s*[-*] (.+)$/gm))add("reflection",body)
 // Questionnaire prompts also appear in prose, numbered steps and nested lists.
 for(const line of (sections.Overview+"\n"+sections.Steps).split("\n")){
  const plain=line.replace(/\]\([^)]+\)/g,"]").replace("[need help?]","")
  if(plain.includes("?"))add("embedded",line.trim().replace(/^(?:[-*]|\d+\.) /,""))
  if(/^\d+\. /.test(line)||/^\*\*Step \w+\*\*/.test(line))add("step",line)
 }
 for(const key of ["work","code","language","indent"] as const)add(key,"")
 return {id,topic:topic.trim(),intro:md(intro),exercise:file.match(/^# Exercise: (.*)$/m)![1].trim(),duration:file.match(/\| Duration \| (.*?) \|/)![1],umbrella:file.includes("../umbrella.svg"),overview:md(sections.Overview),steps:md(sections.Steps),prompts}
}

export function parseArchive():Module[]{
 return Array.from(original("README.md").matchAll(/\[(.*?)\]\(modules\/([\w-]+)\.md\)/g),([,name,id],i)=>{
  const text=original("modules/"+id+".md")
  const topics=text.split("## Topics")[1].split(/^### /m).slice(1)
  return {id,name,number:i+1,description:text.match(/^### (.+)$/m)![1],level:text.match(/!\[(\w+)\]/)![1],lessons:topics.map(t=>lesson(id,t))}
 })
}
