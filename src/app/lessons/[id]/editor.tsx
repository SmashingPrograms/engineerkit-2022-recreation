"use client"
import CodeMirror from "@uiw/react-codemirror"
import {javascript} from "@codemirror/lang-javascript"
import {python} from "@codemirror/lang-python"
import {html} from "@codemirror/lang-html"
import {sql} from "@codemirror/lang-sql"
import {shell} from "@codemirror/legacy-modes/mode/shell"
import {ruby} from "@codemirror/legacy-modes/mode/ruby"
import {StreamLanguage,indentUnit} from "@codemirror/language"
import {EditorState} from "@codemirror/state"
const languages:Record<string,ReturnType<typeof javascript>|StreamLanguage<unknown>>={
 TypeScript:javascript({typescript:true,jsx:true}),JavaScript:javascript(),Python:python(),Bash:StreamLanguage.define(shell),Ruby:StreamLanguage.define(ruby),HTML:html(),SQL:sql()
}
export default function Editor({values,update}:{values:Record<string,string>,update:(kind:string,v:string)=>void}){
 const lang=values.language||"TypeScript"
 const indent=values.indent||"2"
 return <div className="editor">
 <div className="actions"><select aria-label="Language" value={lang} onChange={e=>update("language",e.target.value)}>{Object.keys(languages).map(l=><option key={l}>{l}</option>)}<option>Plain text</option></select>
 <select aria-label="Indentation" value={indent} onChange={e=>update("indent",e.target.value)}><option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tabs</option></select>
 <a download="solution.txt" href={"data:text/plain;charset=utf-8,"+encodeURIComponent(values.code||"")}>Download</a></div>
 <CodeMirror theme="dark" height="330px" value={values.code||""} extensions={[languages[lang]||[],indentUnit.of(indent==="tab"?"\t":indent==="4"?"    ":"  "),EditorState.tabSize.of(indent==="2"?2:4)]} onChange={v=>update("code",v)}/>
 </div>
}
