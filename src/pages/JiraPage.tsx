import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { RankingPanel } from "../components/RankingPanel";
import { submitRanking, type RankingSummary } from "../lib/rankings";

// ─── Types ────────────────────────────────────────────────────────────────────
type BallColor = "red"|"blue"|"green"|"yellow"|"purple"|"orange"|"pink"|"teal";
type CardColor = "red"|"blue"|"green"|"yellow"|"purple"|"orange"|"pink"|"teal"|"gray";

interface Ticket {
  id: string;
  key: string;
  title: string;
  color: CardColor;
  assignee: string;
  priority: "highest"|"high"|"medium"|"low"|"lowest";
  type: "bug"|"story"|"task"|"epic";
  storyPoints?: number;
}

interface Column {
  id: string;
  label: string;
  tickets: Ticket[];
}

interface Tube { balls: BallColor[]; }

// ─── Static Data ──────────────────────────────────────────────────────────────
const CARD_BG: Record<CardColor,{bg:string;tag:string;text:string}> = {
  red:    {bg:"#fff1f0",tag:"#ffa39e",text:"#a8071a"},
  blue:   {bg:"#e6f4ff",tag:"#91caff",text:"#0958d9"},
  green:  {bg:"#f6ffed",tag:"#b7eb8f",text:"#237804"},
  yellow: {bg:"#fffbe6",tag:"#ffe58f",text:"#ad6800"},
  purple: {bg:"#f9f0ff",tag:"#d3adf7",text:"#531dab"},
  orange: {bg:"#fff7e6",tag:"#ffd591",text:"#ad4e00"},
  pink:   {bg:"#fff0f6",tag:"#ffadd2",text:"#9e1068"},
  teal:   {bg:"#e6fffb",tag:"#87e8de",text:"#006d75"},
  gray:   {bg:"#fafafa",tag:"#d9d9d9",text:"#434343"},
};

const INITIAL_COLUMNS: Column[] = [
  { id:"todo", label:"할 일", tickets:[
    {id:"t1",key:"PROJ-12",title:"사용자 인증 플로우 개선 및 소셜 로그인 연동 작업 - 재학생/교직원 권한 분기 확인", color:"blue",  assignee:"김철수",priority:"high",   type:"task", storyPoints:5},
    {id:"t2",key:"PROJ-13",title:"메인 대시보드 성능 최적화 - 초기 로딩 3초에서 1초 목표, 위젯 캐시 정책 반영",     color:"yellow",assignee:"이영희",priority:"medium", type:"story",storyPoints:8},
    {id:"t3",key:"PROJ-14",title:"다크모드 전환 시 플리커 버그 수정",                                      color:"red",   assignee:"박민수",priority:"highest",type:"bug"},
  ]},
  { id:"inprogress", label:"진행 중", tickets:[
    {id:"t4",key:"PROJ-08",title:"결제 모듈 리팩토링 — Stripe SDK v4 마이그레이션",                        color:"purple",assignee:"최수진",priority:"high",   type:"task", storyPoints:13},
    {id:"t5",key:"PROJ-09",title:"알림 센터 UI 컴포넌트 신규 개발 - 학사 공지, 장학 안내, 시스템 알림 유형 분리", color:"green", assignee:"정다은",priority:"medium", type:"story",storyPoints:5},
  ]},
  { id:"review", label:"검토 중", tickets:[
    {id:"t6",key:"PROJ-05",title:"API 게이트웨이 레이트 리밋 정책 문서 작성 - 수강신청 집중 시간대 기준 포함", color:"teal",  assignee:"한지원",priority:"low",    type:"task", storyPoints:3},
    {id:"t7",key:"PROJ-06",title:"검색 자동완성 응답 지연 이슈 (avg 800ms) - 학번/교과목명 검색 케이스 재현", color:"orange",assignee:"오성민",priority:"highest",type:"bug"},
  ]},
  { id:"done", label:"완료", tickets:[
    {id:"t8",key:"PROJ-01",title:"CI/CD 파이프라인 GitHub Actions 전환 완료",                              color:"gray",  assignee:"윤지현",priority:"low",    type:"task", storyPoints:8},
    {id:"t9",key:"PROJ-02",title:"디자인 시스템 컬러 토큰 통합 완료",                                      color:"gray",  assignee:"김철수",priority:"medium", type:"epic"},
    {id:"t10",key:"PROJ-03",title:"E2E 테스트 커버리지 60% → 85% 달성",                                   color:"gray",  assignee:"이영희",priority:"low",    type:"story",storyPoints:5},
  ]},
];

// ─── Ball Sort ────────────────────────────────────────────────────────────────
const TUBE_CAP=4;
const BALL_COLORS:BallColor[]=["red","blue","green","yellow","purple"];
const GAME_DURATION_SEC=90;
const COLUMN_SCORE=200;
const PUZZLE_CLEAR_SCORE=500;
const STAGE_MIN_SOLUTION_MOVES=[0,10,13,16,19,22];
const PUZZLE_COLUMN_LABELS=[
  "해야 할 일",
  "진행 중",
  "검토 중",
  "승인 대기",
  "완료",
  "보류",
  "대기열",
];
function shuffle<T>(a:T[]):T[]{const r=[...a];for(let i=r.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}return r;}
function cloneTubes(tubes:Tube[]):Tube[]{return tubes.map(t=>({balls:[...t.balls]}));}
function makeRandomTubes():Tube[]{
  const all=shuffle(BALL_COLORS.flatMap(c=>[c,c,c,c]as BallColor[]));
  const t:Tube[]=Array.from({length:BALL_COLORS.length},(_,i)=>({balls:all.slice(i*TUBE_CAP,i*TUBE_CAP+TUBE_CAP)}));
  t.push({balls:[]},{balls:[]});return t;
}
function tubeKey(tubes:Tube[]):string{
  return tubes.map(t=>t.balls.join(",")).sort().join("|");
}
function sameColorTube(t:Tube):boolean{
  return t.balls.length>0&&t.balls.every(b=>b===t.balls[0]);
}
function topRunCount(t:Tube):number{
  const top=t.balls.at(-1);
  if(!top)return 0;
  let count=0;
  for(let i=t.balls.length-1;i>=0;i--){if(t.balls[i]!==top)break;count++;}
  return count;
}
function moveBalls(tubes:Tube[],from:number,to:number):Tube[]{
  const next=cloneTubes(tubes);
  const moving=Math.min(topRunCount(next[from]),TUBE_CAP-next[to].balls.length);
  const chunk=next[from].balls.splice(next[from].balls.length-moving,moving);
  next[to].balls.push(...chunk);
  return next;
}
function candidateMoves(tubes:Tube[]):{from:number;to:number;score:number}[]{
  const moves:{from:number;to:number;score:number}[]=[];
  for(let from=0;from<tubes.length;from++){
    const source=tubes[from];
    if(source.balls.length===0||tubeComplete(source))continue;
    const top=source.balls.at(-1)!;
    const run=topRunCount(source);
    for(let to=0;to<tubes.length;to++){
      if(from===to)continue;
      const target=tubes[to];
      if(target.balls.length>=TUBE_CAP)continue;
      if(target.balls.length>0&&target.balls.at(-1)!==top)continue;
      if(target.balls.length===0&&sameColorTube(source))continue;
      const moving=Math.min(run,TUBE_CAP-target.balls.length);
      const fillsTube=target.balls.length+moving===TUBE_CAP;
      moves.push({from,to,score:(target.balls.length>0?0:3)+(fillsTube?0:1)});
    }
  }
  return moves.sort((a,b)=>a.score-b.score);
}
function canSolve(tubes:Tube[],maxNodes=35000):boolean{
  const seen=new Set<string>([tubeKey(tubes)]);
  let nodes=0;
  const search=(state:Tube[]):boolean=>{
    if(gameWon(state))return true;
    if(nodes++>maxNodes)return false;
    for(const move of candidateMoves(state)){
      const next=moveBalls(state,move.from,move.to);
      const key=tubeKey(next);
      if(seen.has(key))continue;
      seen.add(key);
      if(search(next))return true;
    }
    return false;
  };
  return search(cloneTubes(tubes));
}
function hasSolutionWithinMoves(tubes:Tube[],maxMoves:number,maxNodes=18000):boolean{
  if(maxMoves<=0)return gameWon(tubes);

  const start=cloneTubes(tubes);
  const seen=new Set<string>([tubeKey(start)]);
  const queue:{state:Tube[];depth:number}[]=[{state:start,depth:0}];
  let cursor=0;

  while(cursor<queue.length&&cursor<maxNodes){
    const {state,depth}=queue[cursor++];
    if(gameWon(state))return true;
    if(depth>=maxMoves)continue;

    for(const move of candidateMoves(state)){
      const next=moveBalls(state,move.from,move.to);
      const key=tubeKey(next);
      if(seen.has(key))continue;
      seen.add(key);
      queue.push({state:next,depth:depth+1});
    }
  }

  return false;
}
function stageMinSolutionMoves(stage:number):number{
  return STAGE_MIN_SOLUTION_MOVES[Math.min(stage-1,STAGE_MIN_SOLUTION_MOVES.length-1)];
}
function makeTubes(stage=1):Tube[]{
  const minMoves=stageMinSolutionMoves(stage);

  for(let i=0;i<120;i++){
    const candidate=makeRandomTubes();
    if(minMoves>0&&hasSolutionWithinMoves(candidate,minMoves-1))continue;
    if(canSolve(candidate))return candidate;
  }
  return [
    {balls:["red","blue","red","blue"]},
    {balls:["blue","red","blue","red"]},
    {balls:["green","yellow","green","yellow"]},
    {balls:["yellow","green","yellow","green"]},
    {balls:["purple","red","purple","red"]},
    {balls:[]},
    {balls:[]},
  ];
}
function tubeComplete(t:Tube){return t.balls.length===TUBE_CAP&&t.balls.every(b=>b===t.balls[0]);}
function gameWon(tubes:Tube[]){return tubes.every(t=>t.balls.length===0||tubeComplete(t));}
function makePuzzleColumns(stage=1):Column[]{
  const templates=INITIAL_COLUMNS.flatMap(col=>col.tickets);
  let seq=0;
  return makeTubes(stage).map((tube,i)=>({
    id:`tube-${i}`,
    label:PUZZLE_COLUMN_LABELS[i]??`업무 ${i+1}`,
    tickets:[...tube.balls].reverse().map(color=>{
      const base=templates[seq%templates.length];
      seq++;
      return {
        ...base,
        id:`card-${i}-${seq}`,
        key:`XDNB-${60+seq}`,
        color,
      };
    }),
  }));
}
function columnComplete(col:Column){
  return col.tickets.length===TUBE_CAP&&col.tickets.every(t=>t.color===col.tickets[0].color);
}
// ─── Shared ───────────────────────────────────────────────────────────────────
const AV_COLORS=["#4f46e5","#0891b2","#16a34a","#dc2626","#9333ea","#d97706","#be185d","#0f766e"];
function Avatar({name,size=22}:{name:string;size?:number}){
  return(
    <div style={{width:size,height:size,borderRadius:"50%",background:AV_COLORS[name.charCodeAt(0)%AV_COLORS.length],
      color:"#fff",fontSize:size*0.42,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",
      flexShrink:0,border:"1.5px solid rgba(255,255,255,0.85)",boxShadow:"0 1px 3px rgba(0,0,0,0.14)"}}>
      {name[0]}
    </div>
  );
}

// ─── Ticket Card ──────────────────────────────────────────────────────────────
function TicketCard({ticket,isDragging,canDrag,onDragStart,onDragEnd}:{
  ticket:Ticket; isDragging:boolean; canDrag:boolean;
  onDragStart:(e:React.DragEvent,id:string,color:CardColor)=>void;
  onDragEnd:()=>void;
}){
  const {bg,tag}=CARD_BG[ticket.color];
  return(
    <div draggable={canDrag}
      onDragStart={e=>{if(!canDrag){e.preventDefault();return;}onDragStart(e,ticket.id,ticket.color);}}
      onDragEnd={onDragEnd}
      style={{background:bg,border:`1px solid ${tag}`,borderLeft:`3px solid ${tag}`,borderRadius:6,
        padding:"clamp(8px, 1.25vh, 13px) 12px clamp(10px, 1.45vh, 16px)",marginBottom:"clamp(5px, 0.85vh, 9px)",height:"clamp(96px, 15.5vh, 132px)",cursor:canDrag?"grab":"default",opacity:isDragging?0.3:canDrag?1:0.86,
        transition:"box-shadow 0.14s,transform 0.14s",userSelect:"none",display:"flex",flexDirection:"column"}}
      onMouseEnter={e=>{const el=e.currentTarget as HTMLElement;el.style.boxShadow="0 4px 14px rgba(0,0,0,0.11)";el.style.transform="translateY(-1px)";}}
      onMouseLeave={e=>{const el=e.currentTarget as HTMLElement;el.style.boxShadow="none";el.style.transform="none";}}
    >
      <p style={{margin:"0 0 clamp(7px, 1vh, 12px)",fontSize:13,color:"#1a1a1a",lineHeight:1.42,fontWeight:400,overflow:"hidden",display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",minHeight:0,flex:1}}>{ticket.title}</p>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:6,minWidth:0}}>
          <span style={{width:17,height:17,border:"2px solid #579dff",borderRadius:3,color:"#0c66e4",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,lineHeight:1,flexShrink:0}}>✓</span>
          <span style={{fontSize:13,color:"#5e6c84",fontWeight:700,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{ticket.key}</span>
        </div>
        <Avatar name={ticket.assignee} size={24}/>
      </div>
    </div>
  );
}

// ─── Kanban Column ────────────────────────────────────────────────────────────
const COL_TOP:Record<string,string>={todo:"#8c8c8c",inprogress:"#1677ff",review:"#faad14",done:"#52c41a"};

function KanbanCol({col,draggingId,draggingColor,canInteract,onDragStart,onDragEnd,onDrop}:{
  col:Column; draggingId:string|null; draggingColor:CardColor|null;
  canInteract:boolean;
  onDragStart:(e:React.DragEvent,id:string,color:CardColor)=>void;
  onDragEnd:()=>void;
  onDrop:(colId:string)=>void;
}){
  const [overCol,setOverCol]=useState(false);

  const canAccept = !!(canInteract && draggingId && draggingColor && (
    col.tickets.length===0 ||
    (col.tickets.length<TUBE_CAP&&col.tickets[0]?.color===draggingColor)
  ));
  const complete=columnComplete(col);

  return(
    <div style={{flex:"1 1 0",minWidth:0,minHeight:0,display:"flex",flexDirection:"column",background:"#f4f5f7",borderRadius:6,padding:"0 clamp(4px, 0.5vw, 6px) 6px"}}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:7,padding:"clamp(6px, 0.9vh, 8px) 0 clamp(7px, 1vh, 10px)",borderTop:`3px solid ${complete?"#52c41a":COL_TOP[col.id]??"#8c8c8c"}`}}>
        <span style={{fontSize:12,fontWeight:700,color:"#1a1a1a",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",minWidth:0}}>{col.label}</span>
        <span style={{fontSize:11,fontWeight:600,color:"#595959",background:"#f0f0f0",borderRadius:10,padding:"1px 7px"}}>{col.tickets.length}</span>
        <div style={{marginLeft:"auto",display:"flex",gap:2}}>
          <button style={{border:"none",background:"none",cursor:"pointer",color:"#8c8c8c",fontSize:16,padding:"1px 5px",borderRadius:4,lineHeight:1}}
            onMouseEnter={e=>(e.currentTarget.style.background="#f0f0f0")}
            onMouseLeave={e=>(e.currentTarget.style.background="none")}>+</button>
          <button style={{border:"none",background:"none",cursor:"pointer",color:"#8c8c8c",fontSize:13,padding:"1px 5px",borderRadius:4}}
            onMouseEnter={e=>(e.currentTarget.style.background="#f0f0f0")}
            onMouseLeave={e=>(e.currentTarget.style.background="none")}>•••</button>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={e=>{if(!canAccept)return;e.preventDefault();setOverCol(true);}}
        onDragLeave={()=>{setOverCol(false);}}
        onDrop={e=>{e.preventDefault();setOverCol(false);if(canAccept)onDrop(col.id);}}
        style={{
          flex:1,minHeight:0,padding:"2px 0",position:"relative",
          display:"flex",flexDirection:"column",justifyContent:"flex-end",
          background:complete?"rgba(82,196,26,0.04)":overCol&&canAccept?"rgba(22,119,255,0.03)":"#f4f5f7",
          borderRadius:6,
          border:complete?"1.5px solid rgba(82,196,26,0.45)":overCol&&canAccept?"1.5px dashed #4096ff":draggingId&&canAccept?"1.5px dashed rgba(22,119,255,0.26)":"1.5px dashed transparent",
          transition:"background 0.12s,border-color 0.12s",
        }}
      >
        {col.tickets.map((t,idx)=>(
          <div key={t.id}
            onDragOver={e=>{if(!canAccept)return;e.stopPropagation();e.preventDefault();setOverCol(true);}}
          >
            {idx===0&&overCol&&canAccept&&draggingId&&(
              <div style={{height:3,background:"#1677ff",borderRadius:2,margin:"0 4px 5px",opacity:0.8}}/>
            )}
            <TicketCard ticket={t} isDragging={draggingId===t.id} canDrag={canInteract&&idx===0} onDragStart={onDragStart} onDragEnd={onDragEnd}/>
          </div>
        ))}

        {overCol&&canAccept&&col.tickets.length===0&&draggingId&&(
          <div style={{height:3,background:"#1677ff",borderRadius:2,margin:"3px 4px 0",opacity:0.8}}/>
        )}
      </div>
    </div>
  );
}

// ─── Kanban Board ─────────────────────────────────────────────────────────────
function KanbanBoard(){
  const navigate=useNavigate();
  const [phase,setPhase]=useState<"ready"|"waiting"|"playing"|"finished">("ready");
  const [columns,setColumns]=useState<Column[]>(()=>makePuzzleColumns(1));
  const [draggingId,setDraggingId]=useState<string|null>(null);
  const [draggingColor,setDraggingColor]=useState<CardColor|null>(null);
  const [draggingColId,setDraggingColId]=useState<string|null>(null);
  const [moves,setMoves]=useState(0);
  const [puzzleMoves,setPuzzleMoves]=useState(0);
  const [score,setScore]=useState(0);
  const [timeLeft,setTimeLeft]=useState(GAME_DURATION_SEC);
  const [puzzleIndex,setPuzzleIndex]=useState(1);
  const [completedTotal,setCompletedTotal]=useState(0);
  const [history,setHistory]=useState<Column[][]>([]);
  const [showRanking,setShowRanking]=useState(false);
  const [rankingSummary,setRankingSummary]=useState<RankingSummary|null>(null);
  const [savingRanking,setSavingRanking]=useState(false);
  const savedRankingKey=useRef<string|null>(null);
  const completedColumnIdsRef=useRef<Set<string>>(new Set());

  useEffect(()=>{
    const openRanking=()=>setShowRanking(true);
    window.addEventListener("open-jira-ranking",openRanking);
    return()=>window.removeEventListener("open-jira-ranking",openRanking);
  },[]);

  const handleDragStart=useCallback((e:React.DragEvent,id:string,color:CardColor)=>{
    if(phase!=="playing"){e.preventDefault();return;}
    const source=columns.find(col=>col.tickets[0]?.id===id);
    if(!source){e.preventDefault();return;}
    setDraggingColId(source.id);setDraggingId(id);setDraggingColor(color);e.dataTransfer.effectAllowed="move";
  },[columns,phase]);
  const handleDragEnd=useCallback(()=>{setDraggingId(null);setDraggingColor(null);setDraggingColId(null);},[]);

  const handleDrop=useCallback((targetColId:string)=>{
    if(phase!=="playing")return;
    if(!draggingId||!draggingColId||targetColId===draggingColId)return;
    const source=columns.find(col=>col.id===draggingColId);
    const target=columns.find(col=>col.id===targetColId);
    const ticket=source?.tickets[0];
    if(!source||!target||!ticket||target.tickets.length>=TUBE_CAP)return;
    if(target.tickets.length>0&&target.tickets[0].color!==ticket.color)return;

    const next=columns.map(col=>{
      if(col.id===draggingColId)return{...col,tickets:col.tickets.slice(1)};
      if(col.id===targetColId)return{...col,tickets:[ticket,...col.tickets]};
      return col;
    });

    const nextTarget=next.find(col=>col.id===targetColId);
    if(nextTarget&&columnComplete(nextTarget)&&!completedColumnIdsRef.current.has(targetColId)){
      const nextMoveCount=puzzleMoves+1;
      const moveBonus=Math.max(0,80-nextMoveCount*3);
      completedColumnIdsRef.current.add(targetColId);
      setCompletedTotal(total=>total+1);
      setScore(current=>current+COLUMN_SCORE+moveBonus);
    }

    setHistory(h=>[...h,columns]);
    setColumns(next);
    setMoves(m=>m+1);
    setPuzzleMoves(m=>m+1);
    handleDragEnd();
  },[columns,draggingId,draggingColId,handleDragEnd,phase,puzzleMoves]);

  const reset=()=>{
    setColumns(makePuzzleColumns(1));
    setDraggingId(null);setDraggingColor(null);setDraggingColId(null);
    setMoves(0);setPuzzleMoves(0);setScore(0);setTimeLeft(GAME_DURATION_SEC);setPuzzleIndex(1);setCompletedTotal(0);
    completedColumnIdsRef.current=new Set();
    setHistory([]);
    setRankingSummary(null);setSavingRanking(false);savedRankingKey.current=null;setShowRanking(false);
    setPhase("playing");
  };
  const startGame=()=>{
    setColumns(makePuzzleColumns(1));
    setDraggingId(null);setDraggingColor(null);setDraggingColId(null);
    setMoves(0);setPuzzleMoves(0);setScore(0);setTimeLeft(GAME_DURATION_SEC);setPuzzleIndex(1);setCompletedTotal(0);
    completedColumnIdsRef.current=new Set();
    setHistory([]);
    setRankingSummary(null);setSavingRanking(false);savedRankingKey.current=null;setShowRanking(false);
    setPhase("playing");
  };
  const undo=()=>{
    if(!history.length)return;
    setColumns(history.at(-1)!);
    setHistory(h=>h.slice(0,-1));
    setMoves(m=>Math.max(0,m-1));
    setPuzzleMoves(m=>Math.max(0,m-1));
    setDraggingId(null);setDraggingColor(null);setDraggingColId(null);
  };
  const done=columns.filter(columnComplete).length;

  useEffect(()=>{
    if(phase!=="playing")return;
    const timer=window.setInterval(()=>{
      setTimeLeft(t=>{
        if(t<=1){
          setPhase("finished");
          return 0;
        }
        return t-1;
      });
    },1000);
    return()=>window.clearInterval(timer);
  },[phase]);

  useEffect(()=>{
    if(phase!=="playing"||done!==BALL_COLORS.length)return;
    const timeoutId=window.setTimeout(()=>{
      setScore(current=>current+PUZZLE_CLEAR_SCORE);
      const nextPuzzleIndex=puzzleIndex+1;
      setColumns(makePuzzleColumns(nextPuzzleIndex));
      setHistory([]);
      setPuzzleMoves(0);
      setPuzzleIndex(nextPuzzleIndex);
      setDraggingId(null);setDraggingColor(null);setDraggingColId(null);
      completedColumnIdsRef.current=new Set();
    },0);
    return()=>window.clearTimeout(timeoutId);
  },[done,phase,puzzleIndex]);

  useEffect(()=>{
    if(phase!=="finished")return;
    const key=`${moves}-${score}-${completedTotal}`;
    if(savedRankingKey.current===key)return;
    savedRankingKey.current=key;
    const timeoutId=window.setTimeout(()=>{
      setSavingRanking(true);

      void submitRanking({
        gameType:"jira",
        score,
        accuracy:100,
        durationSec:GAME_DURATION_SEC,
        completedCount:completedTotal,
        metadata:{moves,puzzles:puzzleIndex-1},
      }).then(setRankingSummary).finally(()=>setSavingRanking(false));
    },0);
    return()=>window.clearTimeout(timeoutId);
  },[completedTotal,moves,puzzleIndex,score,phase]);

  const formatTime=(seconds:number)=>`${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;

  return(
    <>
      <div style={{display:"flex",alignItems:"center",gap:"clamp(7px, 0.9vw, 12px)",marginBottom:"clamp(8px, 1.2vh, 14px)",padding:"clamp(7px, 1vh, 9px) 12px",background:"#fafafa",borderRadius:7,border:"1px solid #f0f0f0",flexShrink:0,whiteSpace:"nowrap"}}>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Time <strong style={{color:timeLeft<=10?"#c42b1c":"#1677ff"}}>{formatTime(timeLeft)}</strong></div>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Stage <strong style={{color:"#1677ff"}}>{puzzleIndex}</strong></div>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Total Moves <strong style={{color:"#1677ff"}}>{moves}</strong></div>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Stage Moves <strong style={{color:"#1677ff"}}>{puzzleMoves}</strong></div>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Solved <strong style={{color:"#52c41a"}}>{done}</strong><span style={{color:"#8c8c8c"}}>/{BALL_COLORS.length}</span></div>
        <div style={{fontSize:13,color:"#1a1a1a"}}>Score <strong style={{color:"#0c66e4"}}>{score.toLocaleString()}</strong></div>
        <div style={{flex:1,height:5,background:"#f0f0f0",borderRadius:3,overflow:"hidden"}}>
          <div style={{height:"100%",width:`${(done/BALL_COLORS.length)*100}%`,background:"linear-gradient(90deg,#1677ff,#52c41a)",borderRadius:3,transition:"width 0.4s"}}/>
        </div>
        <button onClick={undo} disabled={!history.length} style={{padding:"4px 11px",borderRadius:5,border:"1px solid #d9d9d9",background:history.length?"#fff":"#fafafa",color:history.length?"#434343":"#bfbfbf",fontSize:12,cursor:history.length?"pointer":"not-allowed",fontWeight:500}}>↩ 되돌리기</button>
        <button onClick={reset} style={{padding:"4px 11px",borderRadius:5,border:"1px solid #d9d9d9",background:"#fff",color:"#434343",fontSize:12,cursor:"pointer",fontWeight:500}}>↺ 새 게임</button>
      </div>
      {showRanking&&(
        <div style={{position:"fixed",top:64,right:18,zIndex:200,width:"min(360px, calc(100vw - 24px))"}}>
          <RankingPanel gameType="jira" currentScore={phase==="finished"?score:undefined} variant="jira" onClose={()=>setShowRanking(false)}/>
        </div>
      )}
      {phase==="ready"&&(
        <div style={{position:"fixed",top:52,right:0,bottom:0,left:0,zIndex:180,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,.2)",backdropFilter:"blur(1.5px)"}}>
          <div role="dialog" aria-modal="true" style={{width:"min(400px, calc(100vw - 24px))",height:300,background:"#fff",border:"1px solid #dfe1e6",borderRadius:6,boxShadow:"0 18px 46px rgba(9,30,66,.18)",padding:0,overflow:"hidden",transform:"translateY(-60px)"}}>
            <div style={{padding:"18px 22px 0",position:"relative"}}>
              <button type="button" aria-label="닫기" onClick={()=>setPhase("waiting")} style={{position:"absolute",top:12,right:14,border:0,background:"transparent",color:"#172b4d",fontSize:22,lineHeight:1,cursor:"pointer"}}>×</button>
              <div style={{fontSize:17,fontWeight:800,color:"#172b4d",marginBottom:4}}>스프린트 작업을 시작하세요.</div>
              <div style={{fontSize:13,color:"#44546f",lineHeight:1.45,marginBottom:14}}>같은 색상의 업무 카드를 한 열로 정리하세요.</div>
              <label style={{display:"block",fontSize:13,fontWeight:700,color:"#172b4d",marginBottom:8}}>작업 보드</label>
              <input readOnly value="ALT_TAB" style={{width:"100%",height:36,border:"1px solid #8590a2",borderRadius:3,padding:"0 10px",fontSize:14,color:"#172b4d",outline:"none",marginBottom:10}}/>
              <label style={{display:"block",fontSize:13,fontWeight:800,color:"#172b4d",marginBottom:8}}>진행 안내</label>
              <div style={{border:"1px solid #dfe1e6",borderRadius:4,background:"#f7f8f9",padding:"9px 11px",fontSize:13,color:"#44546f",lineHeight:1.45}}>
                맨 위 카드만 이동하세요.<br/>
                빈 열 또는 같은 색상의 카드 위로 옮겨 정리하세요.
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",padding:"16px 22px 18px"}}>
              <button type="button" onClick={startGame} style={{height:38,padding:"0 18px",border:0,borderRadius:4,background:"#0c66e4",color:"#fff",fontSize:14,fontWeight:800,cursor:"pointer"}}>업무 시작</button>
            </div>
          </div>
        </div>
      )}
      {phase==="waiting"&&(
        <div style={{position:"fixed",top:52,right:0,bottom:0,left:0,zIndex:170,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,.28)",backdropFilter:"blur(2.5px)"}}>
          <button type="button" onClick={startGame} style={{minWidth:154,height:44,border:"1px solid #0c66e4",borderRadius:6,background:"#0c66e4",color:"#fff",fontSize:15,fontWeight:800,cursor:"pointer",boxShadow:"0 14px 34px rgba(12,102,228,.28)"}}>업무 시작</button>
        </div>
      )}
      {phase==="finished"&&(
        <div style={{position:"fixed",top:52,right:0,bottom:0,left:0,zIndex:180,display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(255,255,255,.42)",backdropFilter:"blur(2px)"}}>
          <div style={{width:"min(430px, calc(100vw - 24px))",background:"#fff",border:"1px solid #dfe1e6",borderRadius:6,boxShadow:"0 22px 54px rgba(9,30,66,.2)",padding:22,position:"relative"}}>
            <button
              type="button"
              aria-label="닫기"
              onClick={()=>setPhase("waiting")}
              style={{position:"absolute",top:12,right:14,width:28,height:28,border:0,background:"transparent",color:"#172b4d",fontSize:22,lineHeight:1,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}
            >
              ×
            </button>
            <div style={{fontSize:20,fontWeight:800,color:"#172b4d",marginBottom:14}}>스프린트 완료</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:14}}>
              {[["점수",score.toLocaleString()],["스테이지",String(puzzleIndex)],["완료 개수",String(completedTotal)],["현재 순위",savingRanking?"저장 중...":rankingSummary?.rank?`#${rankingSummary.rank}`:"-"]].map(([label,value])=>(
                <div key={label} style={{background:"#f4f5f7",borderRadius:5,padding:"10px 8px"}}>
                  <div style={{fontSize:11,color:"#626f86",marginBottom:4}}>{label}</div>
                  <div style={{fontSize:16,fontWeight:800,color:"#172b4d"}}>{value}</div>
                </div>
              ))}
            </div>
            <div style={{fontSize:13,color:rankingSummary?.error?"#c42b1c":"#44546f",marginBottom:18}}>
              {savingRanking?"저장 중...":rankingSummary?.error??`최고 점수: ${rankingSummary?.myBest?.toLocaleString()??"-"}`}
            </div>
            <div style={{display:"flex",justifyContent:"flex-end",gap:8}}>
              <button onClick={()=>navigate("/")} style={{height:32,padding:"0 12px",border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#0c66e4",fontWeight:700,cursor:"pointer"}}>메인으로</button>
              <button onClick={()=>setShowRanking(true)} style={{height:32,padding:"0 12px",border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#0c66e4",fontWeight:700,cursor:"pointer"}}>랭킹 보기</button>
              <button onClick={reset} style={{height:32,padding:"0 12px",border:"none",borderRadius:4,background:"#0c66e4",color:"#fff",fontWeight:800,cursor:"pointer"}}>다시 시작</button>
            </div>
          </div>
        </div>
      )}
      <div style={{display:"flex",gap:"clamp(6px, 0.7vw, 8px)",overflow:"hidden",padding:"2px 0 0",alignItems:"stretch",flex:1,minHeight:0}}>
        {columns.map(col=>(
          <KanbanCol key={col.id} col={col}
            draggingId={draggingId} draggingColor={draggingColor}
            canInteract={phase==="playing"}
            onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDrop={handleDrop}
          />
        ))}
      </div>
    </>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App(){
  const [sideOpen,setSideOpen]=useState(true);
  const navigate=useNavigate();

  return(
    <div style={{height:"100vh",overflow:"hidden",background:"#fff",fontFamily:"'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif",display:"flex",flexDirection:"column",fontSize:13,color:"#1a1a1a"}}>

      {/* Top Nav */}
      <header style={{height:52,background:"#fff",borderBottom:"1px solid #dfe1e6",display:"grid",gridTemplateColumns:"240px 1fr",alignItems:"center",flexShrink:0,zIndex:100}}>
        <div style={{height:"100%",display:"flex",alignItems:"center",gap:10,padding:"0 16px",borderRight:"1px solid #dfe1e6"}}>
          <button aria-label="앱" style={{border:"none",background:"none",cursor:"pointer",color:"#44546f",fontSize:17,padding:2,lineHeight:1}}>⌘</button>
          <svg width="21" height="21" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="7" fill="#1677ff"/>
            <path d="M16 5L27 16L21.5 21.5L16 16L10.5 21.5L5 16L16 5Z" fill="white" opacity="0.95"/>
            <path d="M16 27L5 16L10.5 10.5L16 16L21.5 10.5L27 16L16 27Z" fill="white" opacity="0.55"/>
          </svg>
          <span style={{fontWeight:700,fontSize:16,color:"#172b4d",letterSpacing:-0.3}}>Jira</span>
          <button onClick={()=>setSideOpen(v=>!v)} aria-label="사이드바" style={{marginLeft:"auto",border:"none",background:"none",cursor:"pointer",color:"#44546f",fontSize:16,padding:2,lineHeight:1}}>◧</button>
        </div>
        <div style={{height:"100%",display:"flex",alignItems:"center",gap:8,padding:"0 12px"}}>
        <div style={{flex:"1 1 auto",maxWidth:800,background:"#fff",border:"1px solid #b3b9c4",borderRadius:5,display:"flex",alignItems:"center",padding:"0 10px",gap:7,height:32,cursor:"text"}}
          onMouseEnter={e=>(e.currentTarget.style.borderColor="#1677ff")}
          onMouseLeave={e=>(e.currentTarget.style.borderColor="#b3b9c4")}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#44546f" strokeWidth="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <input placeholder="검색" style={{background:"none",border:"none",outline:"none",color:"#1a1a1a",fontSize:13,flex:1,minWidth:0}}/>
        </div>
          <button style={{height:34,padding:"0 13px",border:"none",borderRadius:4,background:"#0c66e4",color:"#fff",fontSize:13,fontWeight:700,cursor:"pointer"}}>+ 만들기</button>
          <div style={{marginLeft:"auto",display:"flex",alignItems:"center"}}>
            <button
              type="button"
              onClick={()=>window.dispatchEvent(new Event("open-jira-ranking"))}
              style={{height:32,padding:"0 12px",border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#0c66e4",fontSize:13,fontWeight:800,cursor:"pointer",marginRight:8}}
            >
              랭킹
            </button>
            <button
              type="button"
              aria-label="메인으로 이동"
              onClick={()=>navigate("/")}
              style={{width:48,height:52,border:"none",background:"transparent",color:"#202124",fontSize:22,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",lineHeight:1,transition:"background 0.15s,color 0.15s"}}
              onMouseEnter={e=>{
                e.currentTarget.style.background="#c42b1c";
                e.currentTarget.style.color="#fff";
              }}
              onMouseLeave={e=>{
                e.currentTarget.style.background="transparent";
                e.currentTarget.style.color="#202124";
              }}
            >
              ×
            </button>
          </div>
        </div>
      </header>

      <div style={{display:"flex",flex:1,minHeight:0,overflow:"hidden"}}>
        {/* Sidebar */}
        <aside style={{width:sideOpen?240:50,background:"#fff",borderRight:"1px solid #dfe1e6",flexShrink:0,transition:"width 0.2s",overflow:"hidden",display:"flex",flexDirection:"column",minHeight:0}}>
          <button onClick={()=>setSideOpen(v=>!v)} style={{border:"none",background:"none",cursor:"pointer",padding:"6px 13px",color:"#172b4d",textAlign:"left",flexShrink:0,display:"flex",alignItems:"center",gap:7,fontSize:12.5}}
            onMouseEnter={e=>(e.currentTarget.style.background="#f5f5f5")}
            onMouseLeave={e=>(e.currentTarget.style.background="none")}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
            {sideOpen&&<span style={{fontWeight:800,color:"#172b4d"}}>탐색</span>}
          </button>
          {[{icon:"◎",l:"추천 항목",arrow:false},{icon:"◷",l:"최근",arrow:true},{icon:"☆",l:"별표 표시됨",arrow:true},{icon:"⌘",l:"앱",arrow:false},{icon:"⌁",l:"스페이스",arrow:false}].map(({icon,l,arrow})=>(
            <div key={l} style={{padding:"3px 16px",color:"#172b4d",cursor:"pointer",display:"flex",alignItems:"center",gap:8,whiteSpace:"nowrap",fontSize:13,fontWeight:700}}
              onMouseEnter={e=>(e.currentTarget.style.background="#f5f5f5")}
              onMouseLeave={e=>(e.currentTarget.style.background="none")}>
              <span style={{fontSize:14,width:16,textAlign:"center",flexShrink:0,color:"#253858"}}>{icon}</span>
              {sideOpen&&l}
              {sideOpen&&arrow&&<span style={{marginLeft:"auto",color:"#253858",fontSize:16}}>›</span>}
            </div>
          ))}
          {sideOpen&&<>
            <div style={{borderTop:"1px solid #f0f0f0",margin:"8px 0 10px"}}/>
            <div style={{padding:"0 16px 7px",fontSize:12,color:"#626f86",fontWeight:800}}>최근</div>
          </>}
          {[
            {icon:"🎓",label:"학사 포털 개선",active:true,bg:"#00b8d9"},
            {icon:"📝",label:"수강신청 개선",bg:"#ff5630"},
            {icon:"📚",label:"졸업요건 점검",bg:"#6554c0"},
            {icon:"💬",label:"캠퍼스 민원",bg:"#ffab00"},
            {icon:"🏫",label:"비교과 관리",bg:"#36b37e"},
          ].map(item=>(
            <div key={item.label} style={{padding:"5px 12px",background:item.active?"#e9f2ff":"transparent",borderRadius:6,margin:"0 12px 2px",fontSize:13,color:item.active?"#0c66e4":"#172b4d",fontWeight:item.active?700:500,display:"flex",alignItems:"center",gap:9,cursor:"pointer",whiteSpace:"nowrap"}}
              onMouseEnter={e=>(e.currentTarget.style.background="#f5f5f5")}
              onMouseLeave={e=>(e.currentTarget.style.background=item.active?"#e9f2ff":"transparent")}>
              <span style={{width:22,height:22,borderRadius:5,background:item.bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,flexShrink:0}}>{item.icon}</span>
              {sideOpen&&<span style={{overflow:"hidden",textOverflow:"ellipsis",minWidth:0,flex:1}}>{item.label}</span>}
            </div>
          ))}
          {sideOpen&&(
            <div style={{padding:"7px 16px",color:"#172b4d",cursor:"pointer",display:"flex",alignItems:"center",gap:10,whiteSpace:"nowrap",fontSize:13,fontWeight:500}}>
              <span style={{fontSize:17,width:18,textAlign:"center",color:"#44546f"}}>☰</span>
              <span>추가 스페이스</span>
              <span style={{marginLeft:"auto",fontSize:18,color:"#44546f"}}>›</span>
            </div>
          )}
          {sideOpen&&<div style={{padding:"12px 16px 7px",fontSize:12,color:"#626f86",fontWeight:800}}>권장</div>}
          {sideOpen&&[
            {icon:"▣",label:"요청 수집",badge:"사용해 보기"},
            {icon:"≡",label:"필터"},
            {icon:"▤",label:"대시보드"},
          ].map(item=>(
            <div key={item.label} style={{padding:"7px 16px",color:"#172b4d",cursor:"pointer",display:"flex",alignItems:"center",gap:10,whiteSpace:"nowrap",fontSize:13,fontWeight:500}}>
              <span style={{fontSize:16,width:18,textAlign:"center",color:"#44546f"}}>{item.icon}</span>
              <span>{item.label}</span>
              {item.badge&&<span style={{marginLeft:"auto",border:"1px solid #bf63f3",borderRadius:4,padding:"1px 4px",fontSize:12,color:"#172b4d",background:"#fff"}}>{item.badge}</span>}
            </div>
          ))}
          <div style={{flex:1}}/>
          {sideOpen&&<div style={{padding:"8px 16px 16px"}}>
            <div style={{padding:"7px 0",color:"#172b4d",cursor:"pointer",display:"flex",alignItems:"center",gap:10,whiteSpace:"nowrap",fontSize:13,fontWeight:500}}>
              <span style={{fontSize:16,width:18,textAlign:"center",color:"#44546f"}}>👥</span>
              <span>팀</span>
              <span style={{marginLeft:"auto",fontSize:16,color:"#44546f"}}>↗</span>
            </div>
            <div style={{padding:"7px 0",color:"#172b4d",cursor:"pointer",display:"flex",alignItems:"center",gap:10,whiteSpace:"nowrap",fontSize:13,fontWeight:500}}>
              <span style={{fontSize:16,width:18,textAlign:"center",color:"#44546f"}}>···</span>
              <span>더 보기</span>
            </div>
          </div>}
        </aside>

        {/* Main */}
        <main style={{flex:1,overflow:"hidden",display:"flex",flexDirection:"column",minWidth:0,minHeight:0,background:"#fff"}}>
          {/* Project header */}
          <div style={{padding:"clamp(9px, 1.4vh, 14px) clamp(18px, 2vw, 26px) 0",borderBottom:"1px solid #dfe1e6",background:"#fff",flexShrink:0}}>
            <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:"clamp(3px, 0.6vh, 6px)"}}>
              <span style={{fontSize:12,color:"#626f86"}}>스페이스</span>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:"clamp(7px, 1.1vh, 12px)"}}>
              <span style={{width:21,height:21,borderRadius:5,background:"#00b8d9",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13}}>🛟</span>
              <h1 style={{margin:0,fontSize:20,fontWeight:800,letterSpacing:-0.5,color:"#172b4d"}}>학사 포털 개선 / 신규개발</h1>
              <button style={{width:31,height:31,border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#44546f",fontSize:15,cursor:"pointer"}}>☷</button>
              <button style={{border:"none",background:"none",color:"#44546f",fontSize:18,cursor:"pointer",padding:"0 2px"}}>···</button>
              <div style={{flex:1}}/>
              <div style={{display:"flex",gap:6}}>
                {["↗","⚡","↪","↕"].map(icon=>(
                  <button key={icon} style={{width:32,height:32,border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#44546f",fontSize:14,cursor:"pointer"}}>{icon}</button>
                ))}
              </div>
            </div>
            <div style={{display:"flex",alignItems:"center",gap:18,overflow:"hidden"}}>
              {["◎ 요약","≡ 타임라인","▤ 백로그","▥ 보드","▣ 캘린더","▦ 목록","▰ 양식","</> 코드","▱ 보관된 업무 항목","▤ 문서","🔗 바로 가기","</> 개발"].map(l=>(
                <button key={l} style={{height:32,border:"none",borderBottom:l.includes("보드")?"2.5px solid #0c66e4":"2.5px solid transparent",background:"none",color:l.includes("보드")?"#0c66e4":"#44546f",fontSize:13,fontWeight:l.includes("보드")?700:600,cursor:"pointer",whiteSpace:"nowrap",padding:"0 0 6px"}}>
                  {l}
                </button>
              ))}
              <button style={{border:"none",background:"none",color:"#172b4d",fontSize:21,cursor:"pointer",padding:"0 0 7px",lineHeight:1}}>+</button>
            </div>
          </div>

          {/* Content */}
          <div style={{padding:"clamp(8px, 1.2vh, 12px) clamp(14px, 1.6vw, 20px)",flex:1,minHeight:0,overflow:"hidden",background:"#fff",display:"flex",flexDirection:"column"}}>
            <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:"clamp(7px, 1vh, 12px)",flexShrink:0}}>
              <div style={{width:170,height:32,border:"1px solid #dfe1e6",borderRadius:4,display:"flex",alignItems:"center",gap:7,padding:"0 9px",background:"#fff",color:"#626f86"}}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                <span style={{fontSize:13}}>보드 검색</span>
              </div>
              <div style={{display:"flex",alignItems:"center"}}>
                {["김","이","박"].map((n,i)=>(
                  <div key={n} style={{marginLeft:i?-6:0,zIndex:4-i}}><Avatar name={n} size={26}/></div>
                ))}
              </div>
              <button style={{height:32,padding:"0 11px",border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#172b4d",fontSize:13,fontWeight:600,cursor:"pointer"}}>☰ 필터</button>
              <div style={{flex:1}}/>
              <button style={{height:34,padding:"0 13px",border:"none",borderRadius:4,background:"#0c66e4",color:"#fff",fontSize:13,fontWeight:800,cursor:"pointer"}}>스프린트 완료</button>
              {["↩","그룹⌄","▧","☷","···"].map(l=>(
                <button key={l} style={{height:32,minWidth:32,padding:"0 10px",border:"1px solid #dfe1e6",borderRadius:4,background:"#fff",color:"#44546f",fontSize:13,fontWeight:600,cursor:"pointer"}}>{l}</button>
              ))}
            </div>
            <KanbanBoard/>
          </div>
        </main>
      </div>
    </div>
  );
} 
