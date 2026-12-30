export type Kind = "outcome" | "resource" | "activity" | "question" | "reflection" | "embedded" | "step" | "work" | "code" | "language" | "indent"
export type Prompt = {id:string; kind:Kind; html:string; hint?:string}
export type Lesson = {
 id:string; topic:string; intro:string; exercise:string; duration:string; umbrella:boolean;
 overview:string; steps:string; prompts:Prompt[]
}
export type Module = {id:string; name:string; number:number; level:string; description:string; lessons:Lesson[]}
export type Entry = Pick<Lesson, "id"|"topic"|"exercise"|"duration"|"umbrella">
export type Summary = Omit<Module,"lessons"> & {lessons:Entry[]}
export type Progress = Record<string,"started"|"completed">
export type Attachment={id:string;name:string}
export const pathFor=(id:string)=>"/lessons/"+id
export const pad=(n:number)=>String(n).padStart(2,"0")
