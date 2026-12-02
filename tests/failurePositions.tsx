// @ts-nocheck -- isolated UI fixture, not a production entry.
import React from 'react';import {createRoot} from 'react-dom/client';
import VideoWorkflowCard from '../src/components/VideoCourseware/VideoWorkflowCard';
import {useVideoCoursewareStore as store} from '../src/store/videoCoursewareStore';
import {wukongFixture as f} from '../src/data/videoCourseware/fixtures';
import {defaultPlayback} from '../src/data/videoCourseware/model';
import '../src/index.css';import '../src/components/VideoCourseware/videoCourseware.css';
const kind=new URLSearchParams(location.search).get('kind')||'plan';
window.store=store;
store.getState().put({...f,id:'failure-position-test',workflowVersion:5,conversationId:'test',coursewareId:0,preferences:{},composition:defaultPlayback,revision:0,resultMessages:[],phase:'failed',readyAssetIds:[],request:'保留原始需求和选页',error:'整课产物检查未通过',job:{kind,start:Date.now(),elapsed:1000,duration:4500}});
function Fixture(){store(s=>s.projects['failure-position-test']);return <main style={{maxWidth:900,margin:'40px auto'}}>{['plan','assets','video-plan','production'].map(stage=><VideoWorkflowCard key={stage} projectId="failure-position-test" stage={stage}/>)}</main>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
