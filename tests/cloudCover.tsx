// @ts-nocheck -- isolated browser review fixture.
import React,{useState} from 'react';import{createRoot}from'react-dom/client';
import Preview from '../src/components/Generator/TeachingContentPreviewModal';
import Picker from '../src/components/Generator/TeachingContentPicker';
import '../src/index.css';
const params=new URLSearchParams(location.search),kind=params.get('kind'),readOnly=params.has('readonly');
function Fixture(){const[a,setA]=useState({id:'cover-test',type:'cloud-pages',teachingSource:{type:'cloud-pages',cloudFileId:'cloud-file-2',cloudScope:'school',pageNumbers:[1,2,3,4,5,6],itemCount:6,name:'2-Unit 1 Colours',sourceLabel:'校本云盘'}});return kind==='picker'?<Picker editAttachment={a} onAdd={()=>{}} onUpdate={x=>window.saved=x}/>:<Preview attachment={a} readOnly={readOnly} onClose={()=>{}} onAdd={x=>window.reopen=x} onRemove={()=>{}} onChange={x=>{window.changed=x;setA(x)}}/>}
window.coverRoot?.unmount();window.coverRoot=createRoot(document.getElementById('root')!);window.coverRoot.render(<Fixture/>);
