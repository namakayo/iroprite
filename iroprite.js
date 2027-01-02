import * as K from "./kita/kita.js";

const {
  Drawv,
  Draw,
  LegacyUI,
  BoxNode,
  Vec,
  Utils,
  Color,
  ClickBlocker,
  Mathk
}=K;

const ver="iroprite 1.3";

//setup
const screenRatio=window.innerWidth/window.innerHeight;

const canv=document.createElement("canvas");
canv.width=window.innerWidth  ;
canv.height=canv.width/screenRatio;
canv.style.position="absolute";
document.body.appendChild(canv);

function newCanvas(){
  const ncanv=document.createElement("canvas");
  ncanv.width=canv.width;
  ncanv.height=canv.height;
  ncanv.style.position="absolute";
  document.body.appendChild(ncanv);
  return ncanv;
}
const pcanv=newCanvas();
pcanv.id="pointercanv";
pcanv.style.zIndex=9999;
const uicanv=newCanvas();

let resizeScreenTimer=0;
function resizeScreen(to){
  if(resizeScreenTimer<=0){
    canv.width=to.x;
    canv.height=to.y;
    pcanv.width=to.x;
    pcanv.height=to.y;
    uicanv.width=to.x;
    uicanvcanv.height=to.y;
    resizeScreenTimer=100;
  }
}

const uidrawer=new K.Drawer(uicanv,0);
const drawer=new K.Drawer(canv,1);
Draw.channel(1);
Draw.set("imageSmoothingEnabled",false);

const pointer=new K.Pointer(pcanv,true);
const worldTouches=new Map();
const uipointer=new K.Pointer(pcanv,true);
const tapTimeLimit=200;
let tapTimer=0;
let tapPos=undefined;
let zoomDistOrigin=undefined;
let zoomOrigin=undefined;
let zoomCamOrigin=undefined;
let zoomCenterOrigin=undefined;
let brushDragging=false;

let layers=[new Map()];
let layersHistory=[[]];
let layersUI=[];
let layersVisible=[true];
const undoLimit=25;
let layersRedo=[[]];
let cached=false;
let caching=false;
let cacheTimer=0;
let cache=[];
let cacheDrawers=[];
let backgroundCache=undefined;
let cachingBackground=false;
let cachingId=0;
let isDrawing=false;
let changed=new Map();
let beforeChanged=new Map();
let cacheChanged=new Map();
let drawing={
  currentLayer:0,
  size:new Vec(64,64)
};
const cachedCanvas=[document.createElement("canvas")];
cachedCanvas[0].width=drawing.size.x;
cachedCanvas[0].height=drawing.size.y;
cacheDrawers.push(new K.Drawer(cachedCanvas[0],"cache0"));

const cam=new K.Cam(canv);
cam.pos=Vec.div(drawing.size,2);
cam.zoom=1;
cam.zoom=canv.width/drawing.size.x;

const mode={
  main:"view",
  popup:null,
  
  fillErase:false,
  fillReplace:false
}
const colorPicker={
  r:0,
  g:0,
  b:0,
  
  h:0,
  s:0,
  l:0,
  pointer:undefined,
  hexId:undefined,
  palGroup:0,
  palSlot:0,
  lastGroup:-1,
  lastSlot:-1
}
const palette=[];
const paletteData=JSON.parse(localStorage.getItem("palette"));

let paletteSlider;
let paletteSliderTouch=undefined;
let paletteSliderScroll=0;
let paletteSliderTouchStart=0;
let paletteSliderScrollStart=0;
let paletteBlocker=false;

let popup=[];

let lastFps=0;
let buttonDisableTimer=0;
let popupButtonDisableTimer=0;
let disablePixelChangeTimer=0;
//unused??
let doubleClickTimer={
  
}
const doubleClickThreshold=300;
let colorGroupUI=[];

let bottomBarId;

let selectFrom;
let selectTo;

let selectClipboard;
let selectPasting=false;
let selectDragFrom;
let selectFromFrom;
let selectToFrom;
let selectDragType;
let selectUndraggableDelay=0;

let sideButtons={};

let toExport;
let exportName="unnamed";

let fullscreen=false;

let printedText="";
let printedTextPriority;
let printedTextTimer=0;

const dpr=window.devicePixelRatio;
const sizes={
  bottomBar:(30*dpr)/360*canv.width,
  layerBar:15*dpr,
  colorSquare:60*dpr,
  colorSliderWidth:10*dpr,
  radialMenuDistanceLimitMin:10*dpr,
  radialMenuDistanceLimitMax:80*dpr,
  inputHeight:8*dpr,
  paletteSliderHeight:3*dpr,
  exportDisplaySize:80*dpr
}

const theme={
  hover:Color.rgb(1,0,0),
  hoverc:Color.rgb(0.6,0,0),
  active:Color.rgb(0,0.2,0.8),
  white:Color.white()
}

let resizeDir=new Vec();
let resizeAmount=new Vec(0,0);
let resizeButtons={};

let layerSliderId;
let layerSliderFrom;
let layerSlider=0;
let layerSliderLast=0;

function changePixel(pos,color=undefined){
  if(disablePixelChangeTimer>0)return;
  //color undefined means delete
  const flooredPos=Vec.floor(pos);
  beforeChanged.set(flooredPos.toString(),layers[drawing.currentLayer].get(flooredPos.toString()));
  changed.set(flooredPos.toString(),color);
  cacheChanged.set(flooredPos.toString(),color);
}
function changePixels(){
  layers[drawing.currentLayer]=new Map([...layers[drawing.currentLayer],...changed]);
  layers[drawing.currentLayer].forEach((color,pos)=>{
    if(color==undefined){
      layers[drawing.currentLayer].delete(pos);
    }
  });
  changed.clear();
}

function brush(p,d){
  isDrawing=true;
  const color=colorPickerColor();
  changePixel(p,color);
  if(d!=undefined){
    const dst=Vec.dst(p,d);
    const amount=dst*12;
    const diff=Vec.sub(p,d);
    const dn=Vec.mul(Vec.normalize(diff),dst);
    for(let i=1/amount;i<1;i+=1/amount){
      const pos=Vec.add(p,Vec.mul(dn,i));
      changePixel(pos,color);
    }
  }
}
function eraser(p,d){
  isDrawing=true;
  changePixel(p);
  if(d!=undefined){
    const dst=Vec.dst(p,d);
    const amount=dst*12;
    const diff=Vec.sub(p,d);
    const dn=Vec.mul(Vec.normalize(diff),dst);
    for(let i=0;i<1;i+=1/amount){
      const pos=Vec.add(p,Vec.mul(dn,i));
      changePixel(pos);
    }
  }
}
function fillBucket(p){
  isDrawing=true;
  const color=mode.fillErase?undefined:colorPickerColor();
  const originPos=Vec.floor(p);
  const visited=new Uint8Array(drawing.size.x*drawing.size.y);
  const layer=new Array();
  const queue=[originPos];
  for(const [stringPos,ncolor] of layers[drawing.currentLayer]){
    const pos=Vec.fromString(stringPos);
    const i=pos.y*drawing.size.x+pos.x;
    if(
      pos.x<0||pos.y<0||
      pos.x>=drawing.size.x||
      pos.y>=drawing.size.y
    )continue;
    layer[i]=ncolor;
  }
  const targetColor=layers[drawing.currentLayer].get(originPos.toString());
  
  visited[originPos.y*drawing.size.x+originPos.x]=1;
  let head=0;
  if(sameColor(targetColor,color)){
    return;
  }
  
  while(head<queue.length){
    const pos=queue[head++];
    const i=pos.y*drawing.size.x+pos.x;
    for(const d of Mathk.d4){
      const adj=Vec.add(pos,d);
      if(adj.x<0||adj.y<0)continue;
      if(adj.x>=drawing.size.x||adj.y>=drawing.size.y)continue;
      
      const i=adj.y*drawing.size.x+adj.x;
      if(visited[i])continue;
      let other=layer[i];
      if(other===0)other=undefined;
      if(!sameColor(other,targetColor))continue;
      
      visited[i]=1;
      queue.push(adj);
    }
    changePixel(pos,color);
  }
}
function replaceBucket(p){
  isDrawing=true;
  const color=mode.fillErase?undefined:colorPickerColor();
  const originPos=Vec.floor(p);
  const targetColor=layers[drawing.currentLayer].get(originPos.toString());
  if(sameColor(targetColor,color)){
    return;
  }
  if(targetColor===undefined){
    for(let x=0;x<drawing.size.x;x++){
      for(let y=0;y<drawing.size.y;y++){
        const pos=new Vec(x,y);
        const ncolor=layers[drawing.currentLayer].get(pos);
        if(sameColor(targetColor,ncolor)){
          changePixel(pos,color);
        }
      }
    }
  }else{
    for(const [stringPos,ncolor] of layers[drawing.currentLayer]){
      if(sameColor(targetColor,ncolor)){
        changePixel(Vec.fromString(stringPos),color);
      }
    }
  }
}
function sameColor(col1,col2){
  if(col1==undefined){
    if(col2==undefined){
      return true;
    }
    return false;
  }
  if(col2==undefined){
    return false;
  }
  return col1.toHex()===col2.toHex();
}
function rectClosest(p,rect,cornerRadius){
  const c=Mathk.clamp;
  const px=p.x;
  const py=p.y;
  const x=rect.x;
  const y=rect.y;
  const w=rect.w;
  const h=rect.h;
  
  const corners={
    "tl":Math.hypot(px-x,py-y),
    "tr":Math.hypot(px-(x+w),py-y),
    "bl":Math.hypot(px-x,py-(y+h)),
    "br":Math.hypot(px-(x+w),py-(y+h))
  }
  let cClosest;
  let cClosestDist=Infinity;
  for(const c in corners){
    if(corners[c]<cClosestDist){
      cClosestDist=corners[c];
      cClosest=c;
    }
  }
  if(cClosestDist<cornerRadius){
    return {closest:cClosest,dist:cClosestDist};
  }
  
  const cx=w>0?(c(px,x,x+w)):(c(px,x+w,x));
  const cy=h>0?(c(py,y,y+y)):(c(py,y+h,y));
  const sides={
    "t":Math.hypot(px-cx,py-y),
    "b":Math.hypot(px-cx,py-(y+h)),
    "l":Math.hypot(px-x,py-cy),
    "r":Math.hypot(px-(x+w),py-cy),
  }
  let closest;
  let closestDist=Infinity;
  for(const s in sides){
    if(sides[s]<closestDist){
      closestDist=sides[s];
      closest=s;
    }
  }
  
  return {closest:closest,dist:closestDist};
}
let rMenu={id:undefined,menus:[],arc:
  {from:0,to:Math.PI}
}
pointer.start=(p,id)=>{
  tapTimer=tapTimeLimit;
  tapPos=p;
  
  if(mode.popup==null){
    for(const [k,t] of pointer.touches){
      if(!(worldTouches.has(id))&&t.y<canv.height-sizes.bottomBar-sizes.layerBar){
        const intersectButton=!ui.touchAreas.every((ta)=>{
          return !K.UIUtils.inside(K.UIUtils.toWorld(p,ui),ta);
        });
        if(!intersectButton){
          worldTouches.set(id,p);
        }
      }
    }
  }
  if(worldTouches.size==2){
    let i=0;
    let t1;
    let t2;
    for(const [key,t] of worldTouches){
      if(i==0){
        t1=t;
      }else if(i==1){
        t2=t;
      }
      i++;
    }
    zoomDistOrigin=Vec.dst(t1,t2);
    zoomOrigin=cam.zoom;
    zoomCamOrigin=Utils.clone(cam);
    zoomCenterOrigin=cam.toWorld(Vec.div(Vec.add(t1,t2),2));
  }
  if(mode.main==="brush"&&worldTouches.size==1&&worldTouches.has(id)){
    brush(cam.toWorld(p));
  }
  if(mode.main==="eraser"&&worldTouches.size==1&&worldTouches.has(id)){
    eraser(cam.toWorld(p));
  }
  if(mode.main==="fill"&&worldTouches.size==1&&worldTouches.has(id)){
    if(!mode.fillReplace){
      fillBucket(cam.toWorld(p));
    }else{
      replaceBucket(cam.toWorld(p));
    }
  }
  if(mode.main==="select"&&worldTouches.size==1&&worldTouches.has(id)){
    if(!selectPasting){
      selectFrom=Vec.floor(cam.toWorld(p));
    }else{
      selectDragFrom=cam.toWorld(p);
      selectFromFrom=new Vec(selectFrom.x,selectFrom.y);
      selectToFrom=new Vec(selectTo.x,selectTo.y);
      const selectRect={x:selectFrom.x,y:selectFrom.y,w:selectTo.x-selectFrom.x,h:selectTo.y-selectFrom.y};
      const s=rectClosest(cam.toWorld(p),selectRect,1/cam.zoom*20);
      if(s.dist<1/cam.zoom*20){
        selectDragType=s.closest;
      }else{
        selectDragType="all";
      }
    }
  }
}
pointer.move=(p,id,d)=>{
  if(mode.popup==null){
    for(const [k,t] of pointer.touches){
      if(t.y<canv.height-80){
        if(worldTouches.has(id)){
          worldTouches.set(id,p);
        }
      }
    }
  }
  if(mode.main==="view"&&worldTouches.size==1){
    cam.pos.subInPlace(Vec.div(d,cam.zoom));
  }else if(worldTouches.size==2){
    if(mode.main!=="view"){
      brushDragging=true;
    }
    let i=0;
    let t1;
    let t2;
    for(const [key,t] of worldTouches){
      if(i==0){
        t1=t;
      }else if(i==1){
        t2=t;
      }
      i++;
    }
    const zoomDist=Vec.dst(t1,t2);
    const zoomAmount=zoomDist/zoomDistOrigin;
    cam.zoom=zoomOrigin*zoomAmount;
    const zoomCenter=cam.toWorld(Vec.div(Vec.add(t1,t2),2));
    const zoomCenterOffset=Vec.sub(zoomCenterOrigin,zoomCenter);
    cam.pos=Vec.add(cam.pos,Vec.div(zoomCenterOffset,cam.zoom));
    
    selectUndraggableDelay=100;
  }
  if(mode.main==="brush"&&worldTouches.size==1&&worldTouches.has(id)){
    brush(cam.toWorld(p),cam.toWorld(Vec.add(p,d)));
  }
  if(mode.main==="eraser"&&worldTouches.size==1&&worldTouches.has(id)){
    eraser(cam.toWorld(p),cam.toWorld(Vec.add(p,d)));
  }
  if(mode.main==="select"&&worldTouches.size==1&&worldTouches.has(id)){
    if(!selectPasting){
      selectTo=Vec.floor(cam.toWorld(p));
    }else if(selectUndraggableDelay<=0){
      const moveBy=(Vec.floor(Vec.sub(cam.toWorld(p),selectDragFrom)));
      switch(selectDragType){
        case "t":
          selectFrom=Vec.add(selectFromFrom,new Vec(0,moveBy.y));
          break;
        case "b":
          selectTo=Vec.add(selectToFrom,new Vec(0,moveBy.y));
          break;
        case "l":
          selectFrom=Vec.add(selectFromFrom,new Vec(moveBy.x,0));
          break;
        case "r":
          selectTo=Vec.add(selectToFrom,new Vec(moveBy.x,0));
          break;
        case "tl":
          selectFrom=Vec.add(selectFromFrom,moveBy);
          break;
        case "tr":
          selectFrom=Vec.add(selectFromFrom,new Vec(0,moveBy.y));
          selectTo=Vec.add(selectToFrom,new Vec(moveBy.x,0));
          break;
        case "bl":
          selectFrom=Vec.add(selectFromFrom,new Vec(moveBy.x,0));
          selectTo=Vec.add(selectToFrom,new Vec(0,moveBy.y));
          break;
        case "br":
          selectTo=Vec.add(selectToFrom,moveBy);
          break;
        case "all":
          selectFrom=Vec.add(selectFromFrom,moveBy);
          selectTo=Vec.add(selectToFrom,moveBy);
          break;
      }
    }
  }
  if(rMenu.id!=undefined){
    if(rMenu.id===id){
      const pos=rMenu.pos;
      let angle=(Vec.angle(Vec.sub(p,pos)).rot-rMenu.offset)%Mathk.TAU;
      let part;
      if(rMenu.half){
        if(angle<Math.PI){
          angle=Mathk.TAU-angle;
          part=(angle<Math.PI*3/2)?0:rMenu.menus.length-1;
        }else{
          angle=(angle%Math.PI+Math.PI)%Math.PI;
          part=Math.floor(angle*rMenu.menus.length/Math.PI);
        }
      }else{
        angle=(angle%Mathk.TAU+Math.PI)%Mathk.TAU;
        part=Math.floor(angle*rMenu.menus.length/Mathk.TAU);
      }
      
      rMenu.cancel=
      Vec.dst(p,pos)<sizes.radialMenuDistanceLimitMin
      ||
      Vec.dst(p,pos)>sizes.radialMenuDistanceLimitMax;
      if(rMenu.cancel){
        for(const m in rMenu.menus){
          const sector=rMenu.menus[m];
          const r=40;
          sector.w=`${r*dpr}px`;
          sector.h=sector.w;
          
          if(sector.color!=undefined){
            sector.fillColor=sector.color.toHex();
          }else{
            sector.fillColor=`${Color.gray(0.9).toHex()}`;
          }
        }
      }else {
        for(const m in rMenu.menus){
          const sector=rMenu.menus[m];
          const selected=m==part;
          const r=selected?50:35;
          sector.w=`${r*dpr}px`;
          sector.h=sector.w;
          
          if(sector.color!=undefined){
            sector.fillColor=sector.color.toHex();
          }else{
            if(selected){
              sector.fillColor=`${Color.gray(1).toHex()}`;
            }else{
              sector.fillColor=`${Color.gray(0.8).toHex()}`;
            }
          }
        }
      }
      rMenu.selected=part;
      rMenu.limitCircle.visible=Vec.dst(p,pos)>sizes.radialMenuDistanceLimitMax;
      ui.draw();
    }
  }
  if(paletteSliderTouch!=undefined){
    if(paletteSliderTouch===id){
      const size=sizes.bottomBar/2-sizes.paletteSliderHeight;
      const padding=dpr*2;
      const paddedSize=size-padding;
      const gap=Math.floor(((ui.w-sizes.bottomBar*0.5)-sizes.bottomBar*1.5)/size+1);
      const count=palette.length/2+1;
      paletteSliderScroll=Mathk.clamp(paletteSliderScrollStart-(paletteSliderTouchStart-p.x),
      -(count-gap)*size,0);
      updatePalette();
    }
  }
  if(layerSliderId!=undefined){
    if(layerSliderId===id){
      const gap=(ui.w-sizes.layerBar*2)/sizes.layerBar;
      
      layerSlider=Mathk.clamp(layerSliderLast-(layerSliderFrom-p.x),
        -(Math.max(0,layers.length-gap)*sizes.layerBar),0
      );
      updateLayersUISlide();
      ui.draw();
    }
  }
}
pointer.end=(p,id)=>{
  if(mode.main==="eyedropper"&&worldTouches.size==1&&worldTouches.has(id)){
    const pos=Vec.floor(cam.toWorld(p));
    const color=layers[drawing.currentLayer].get(pos.toString());
    
    if(color!=undefined){
      const hsl=color.toHsl();
      const hsv=Color.hslToHsv(hsl.h,hsl.s,hsl.l);
      
      colorPicker.h=hsl.h;
      colorPicker.s=hsl.s;
      colorPicker.l=hsl.l;
      updateColorPicker();
      
      let foundPalette=false;
      for(let i=0;i<palette.length;i++){
        const p=palette[i];
        if(p.colors.length<=0)continue;
        for(let j=0;j<p.colors.length;j++){
          const c=p.colors[j];
          
          if(sameColor(c,colorPickerColor())){
            foundPalette=true;
            colorPicker.palGroup=i;
            colorPicker.palSlot=j;
            break;
          }
        }
        if(foundPalette){
          break;
        }
      }
      
      mode.main=mode.before??mode.main;
      updateButtons();
      updatePalette();
    }
  }
  for(const [k,t] of pointer.touches){
    if(worldTouches.has(id)){
      worldTouches.delete(id);
    }
  }
  if(worldTouches.size<2&&brushDragging){
    changed.clear();
    cacheChanged.clear();
    brushDragging=false;
    disablePixelChangeTimer=100;
  }
  
  isDrawing=false;
  if(changed.size>0){
    if(layersHistory[drawing.currentLayer].length>=undoLimit)layersHistory[drawing.currentLayer].splice(0,1);
    layersHistory[drawing.currentLayer].push(new Map(beforeChanged));
    beforeChanged.clear();
    changePixels();
    layersRedo[drawing.currentLayer]=[];
  }
  if(rMenu.id!=undefined){
    if(rMenu.id===id){
      for(const m of rMenu.menus){
        ui.delete(m.id);
      }
      ui.delete(rMenu.limitCircle.id);
      rMenu.limitCircle=undefined;
      rMenu.menus=[];
      rMenu.id=undefined;
      if(rMenu.selected!=null&&!rMenu.cancel){
        rMenu.funcs[rMenu.selected]();
        updateButtons();
      }
      ui.draw();
    }
  }
  if(paletteSliderTouch!=undefined){
    if(paletteSliderTouch===id){
      paletteSliderTouch=undefined;
      paletteSliderScrollStart=paletteSliderScroll;
    }
  }
  if(layerSliderId!=undefined){
    if(layerSliderId===id){
      layerSliderId=undefined;
      layerSliderLast=layerSlider;
    }
  }
}

const ui=new LegacyUI(uidrawer,uipointer);

function radialMenu(pos,id,half=false,offset=0,...menus){
  const count=menus.length;
  rMenu.funcs=[];
  rMenu.arc.to=half?Math.PI:Mathk.TAU;
  rMenu.half=half;
  rMenu.offset=offset;
  
  for(let i=0;i<count;i++){
    const m=menus[i];
    const sector=new BoxNode();
    sector.x=`${pos.x}px`;
    sector.y=`${pos.y}px`;
    const r=40;
    sector.w=`${r*dpr}px`;
    sector.h=sector.w;
    const arcFrom=rMenu.arc.from+(rMenu.arc.to-rMenu.arc.from)*i/count+Math.PI;
    const arcTo=arcFrom+(rMenu.arc.to-rMenu.arc.from)/count;
    sector.fillColor=`${Color.gray(0.9).toHex()}`;
    const angle=((arcFrom+arcTo)/2+offset)%Mathk.TAU;
    sector.style=`circle/from:${arcFrom+offset},to:${arcTo+offset},clockwise:false,inside,textColor:black,
    textOffsetX:${Math.cos(angle)*r*dpr/3},
    textOffsetY:${Math.sin(angle)*r*dpr/3}`;
    sector.text=m.name;
    sector.color=m.fillColor;
    sector.fillColor=sector.color==undefined?"white":sector.color.toHex();
    sector.z=4;
    
    ui.add(sector);
    rMenu.menus.push(sector);
    rMenu.funcs.push(m.func);
  }
  const limitCircle=new BoxNode();
  limitCircle.x=`${pos.x}px`;
  limitCircle.y=`${pos.y}px`;
  const d=sizes.radialMenuDistanceLimitMax*2;
  limitCircle.w=`${d}px`;
  limitCircle.h=limitCircle.w;
  limitCircle.style=`circle/fillColor:${Color.transparent().toHex()},border,borderColor:${Color.rgba(1,0,0,0.5).toHex()},borderWidth:${dpr}`;
  limitCircle.visible=false;
  ui.add(limitCircle);
  rMenu.limitCircle=limitCircle;
  
  rMenu.id=id;
  rMenu.pos=pos;
  rMenu.selected=null;
  ui.draw();
}
const buttonPresets=[
  {
    type:"main",
    name:"select",
    func:()=>{
      switchMainMode("select");
    }
  },
  {
    type:"popup",
    name:"color",
    func:()=>{
      togglePopup("color");
    }
  },
  {
    type:"main",
    name:"brush",
    func:()=>{
      switchMainMode("brush");
    }
  },
  {
    type:"main",
    name:"eraser",
    func:()=>{
      switchMainMode("eraser");
    }
  },
  {
    type:"main",
    name:"fill",
    func:()=>{
      switchMainMode("fill");
    }
  },
  {
    type:"main",
    name:"eyedropper",
    func:()=>{
      switchMainMode("eyedropper");
    }
  },
  {
    type:"main",
    name:"view",
    func:()=>{
      switchMainMode("view");
    }
  },
  {
    type:"popup",
    name:"settings",
    func:()=>{
      togglePopup("settings");
    }
  },
  {
    type:"radial",
    name:"undoredo",
    radial:(p,id,pos)=>{
      radialMenu(pos,id,true,-Math.PI/2,
        {
          name:"redo",
          func:()=>{
            if(layersRedo[drawing.currentLayer]==undefined){
              layersRedo[drawing.currentLayer]=[];
            }
            const redo=layersRedo[drawing.currentLayer].pop();
            if(redo==undefined)return;
            changed=new Map(redo);
            cacheChanged=new Map(redo);
            const undo=new Map();
            for(const [stringPos] of redo){
              undo.set(stringPos,layers[drawing.currentLayer].get(stringPos));
            }
            layersHistory[drawing.currentLayer].push(undo);
            changePixels();
            tryCache();
            print("redo");
          }
        },
        {
          name:"undo",
          func:()=>{
            const undo=layersHistory[drawing.currentLayer].pop();
            if(undo==undefined)return;
            changed=new Map(undo);
            cacheChanged=new Map(undo);
            const redo=new Map();
            for(const [stringPos] of undo){
              redo.set(stringPos,layers[drawing.currentLayer].get(stringPos));
            }
            if(layersRedo[drawing.currentLayer]==undefined){
              layersRedo[drawing.currentLayer]=[];
            }
            layersRedo[drawing.currentLayer].push(redo);
            changePixels();
            tryCache();
            print("undo");
          }
        }
      );
    }
  }
];
function switchMainMode(to){
  if(mode.main===to)return;
  if(mode.main==="select"){
    if(selectPasting){
      return;
    }
  }
  if(Object.keys(sideButtons).length>0){
    removeSideButtons();
  }
  mode.main=to;
  if(to==="select"||to==="fill"){
    initSideButtons(to);
  }
}
const buttons=[]
function initBottomBar(){
  const bbar=new BoxNode(0,1);
  bbar.align=-1;
  bbar.baseline=1;
  bbar.w=1;
  bbar.h=`${sizes.bottomBar}px`;
  bbar.style=`normal/fillColor:${Color.rgb(0,0,0).toHex()}`;
  bbar.z=-2;
  bottomBarId=ui.add(bbar);
  let buttonCount=0;
  function newButton(button){
    const size=sizes.bottomBar/2;
    const margin=dpr;
    const pos=new Vec(Math.floor(buttonCount/2),buttonCount%2===0?1:0);
    const bPos=new Vec(pos.x*size+size/2,canv.height-pos.y*size-size/2);
    if(buttonCount>=6){
      if(buttonCount>=8){
        bPos.x=ui.w-size/2;
        bPos.y=ui.h-sizes.bottomBar-sizes.layerBar-size/2;
      }else{
        bPos.x=ui.w-size/2;
      }
    }
    const b=new BoxNode(
      `${bPos.x}px`,
      `${bPos.y}px`
    );
    
    b.w=`${size-margin*2}px`;
    b.h=`${size-margin*2}px`;
    b.style=`rounded/radius:0.02,fillColor:${Color.white().toHex()},textColor:${Color.rgb(0.2,0.2,0.2).toHex()}`;
    b.clickable=true;
    
    b.activeStyle=b.style+`,fillColor:${theme.active.toHex()},textColor:white`;
    b.text=button.alt??button.name;
    b.onclicks={
      "startend":(p,id)=>{
        if(buttonDisableTimer>0)return;
        if(button.func==undefined)return;
        button.func(p,id);
        updateButtons();
      },
      "start":(p,id)=>{
        if(buttonDisableTimer>0)return;
        if(button.doubleClick){
          if(doubleClickTimer[button.doubleClick]>0){
            button.doubleFunc();
          }else{
            doubleClickTimer[button.doubleClick]=doubleClickThreshold;
          }
        }
        if(button.radial==undefined)return;
        button.radial(p,id,bPos);
        updateButtons();
      }
    };
    ui.add(b);
    b.preset=button;
    buttons.push(b);
    buttonCount++;
  }
  for(const b of buttonPresets){
    newButton(b);
  }
}
function updateButtons(){
  for(const b of buttons){
    b.active=false;
    const bp=b.preset;
    if(bp.type==="main"){
      if(mode.main===bp.name){
        b.active=true;
      }
    }else if(bp.type==="popup"){
      if(mode.popup===bp.name){
        b.active=true;
      }
    }
    if(bp.indicate){
      for(const i of bp.indicate){
        if(i===mode.main){
          b.active=true;
        }
      }
    }
    if(bp.name==="fill"){
      if(b.active){
        if(mode.main==="fillReplace"){
          b.text=mode.fillErase?"repl erase":"repl";
        }else{
          b.text=mode.fillErase?"fill erase":"fill";
        }
      }else{
        b.text="fill";
      }
    }
  }
  ui.draw();
}
function getPixelsBox(pixels){
  let min=new Vec(Infinity,Infinity);
  let max=new Vec(-Infinity,-Infinity);
  for(const stringPos in pixels){
    const pos=Vec.fromString(stringPos);
    min.x=Math.min(min.x,pos.x);
    min.y=Math.min(min.y,pos.y);
    max.x=Math.max(max.x,pos.x);
    max.y=Math.max(max.y,pos.y);
  }
  return {min,max};
}
function scalePixels(pixels, factor) {
  const result={};
  const rect=getPixelsBox(pixels);
  const min=rect.min;

  const size=Vec.sub(
    Vec.add(rect.max,Vec.square(1)),
    min
  );

  const newSize=new Vec(
    Math.ceil(size.x*Math.abs(factor.x)),
    Math.ceil(size.y*Math.abs(factor.y))
  );

  const direction=new Vec(
    Math.sign(factor.x),
    Math.sign(factor.y)
  );

  for(let y=0;y<newSize.y; y++){
    for(let x=0;x<newSize.x; x++){
      const src=new Vec(
        Math.floor(
          (direction.x<0?newSize.x-1-x:x)
          /Math.abs(factor.x)
        ),
        Math.floor(
          (direction.y<0?newSize.y-1-y:y)
          /Math.abs(factor.y)
        )
      );
      const original=Vec.add(src,min);
      const color=pixels[original.toString()];
      const finalX=direction.x<0?(x-newSize.x):x;
      const finalY=direction.y<0?(y-newSize.y):y;
      result[`${finalX},${finalY}`]=color;
    }
  }

  return result;
}
function copySelection(cut=false){
  if(selectFrom!=undefined&&selectTo!=undefined){
    selectClipboard={};
    const selectf=new Vec(
      Math.min(selectFrom.x,selectTo.x),
      Math.min(selectFrom.y,selectTo.y)
    );
    const selectt=new Vec(
      Math.max(selectFrom.x,selectTo.x),
      Math.max(selectFrom.y,selectTo.y)
    );
    for(let x=selectf.x;x<selectt.x;x++){
      for(let y=selectf.y;y<selectt.y;y++){
        selectClipboard[new Vec(x,y).toString()]=
        layers[drawing.currentLayer].get(new Vec(x,y).toString());
        if(cut){
          changePixel(new Vec(x,y),undefined);
        }
      }
    }
    if(cut){
      if(layersHistory[drawing.currentLayer].length>=undoLimit)layersHistory[drawing.currentLayer].splice(0,1);
      layersHistory[drawing.currentLayer].push(new Map(beforeChanged));
      beforeChanged.clear();
      changePixels();
      layersRedo[drawing.currentLayer]=[];
      tryCache();
    }
  }
}
function pasteSelection(){
  selectPasting=true;
  const rect=getPixelsBox(selectClipboard);
  selectFrom=rect.min;
  selectTo=Vec.add(rect.max,Vec.square(1));
  removeSideButtons();
  initSideButtons("selectPasting");
}
function getToPaste(){
  const rect=getPixelsBox(selectClipboard);
  const translateTopLeft=Vec.sub(rect.min,new Vec(0,0));
  const floored={};
  for(const stringPos in selectClipboard){
    const pos=Vec.fromString(stringPos);
    const tpos=Vec.add(pos,translateTopLeft);
    const c=selectClipboard[stringPos];
    floored[tpos.toString()]=c;
  }
  const scaleFactor=Vec.div2(
    Vec.sub(selectTo,selectFrom),
    Vec.sub(Vec.add(rect.max,Vec.square(1)),rect.min)
  );
  let scaled=scalePixels(floored,scaleFactor);
  
  let toPaste={};
  const translate=selectFrom;
  for(const stringPos in scaled){
    const pos=Vec.fromString(stringPos);
    const tpos=Vec.add(pos,translate);
    const c=scaled[stringPos];
    toPaste[tpos.toString()]=c;
  }
  return toPaste;
}
function pasteSelectionConfirm(){
  const toPaste=getToPaste();
  for(const stringPos in toPaste){
    const pos=Vec.fromString(stringPos);
    const c=toPaste[stringPos];
    changePixel(pos,c);
  }
  if(layersHistory[drawing.currentLayer].length>=undoLimit)layersHistory[drawing.currentLayer].splice(0,1);
  layersHistory[drawing.currentLayer].push(new Map(beforeChanged));
  beforeChanged.clear();
  changePixels();
  layersRedo[drawing.currentLayer]=[];
  tryCache();
  selectPasting=false;
  removeSideButtons();
  initSideButtons("select");
}
function pasteSelectionCancel(){
  selectPasting=false;
  removeSideButtons();
  initSideButtons("select");
}
function initSideButtons(type){
  if(Object.keys(sideButtons).length===0){
    let buttons;
    if(type==="select"){
      buttons=[
        {
          name:"paste",
          func:()=>{
            if(selectClipboard){
              pasteSelection();
            }
          }
        },
        {
          name:"copy",
          func:()=>{
            copySelection();
            print("copied");
          }
        },
        {
          name:"cut",
          func:()=>{
            copySelection(true);
            print("cut");
          }
        }
      ]
    }else if(type==="selectPasting"){
      buttons=[
        {
          name:"confirm",
          func:()=>{
            pasteSelectionConfirm();
            print("pasted");
          }
        },
        {
          name:"cancel",
          func:()=>{
            pasteSelectionCancel();
          }
        }
      ]
    }else if(type==="fill"){
      buttons=[
        {
          name:"replace",
          indicate:"fillReplace",
          func:()=>{
            mode.fillReplace=!mode.fillReplace;
          }
        },
        {
          name:"erase",
          indicate:"fillErase",
          func:()=>{
            mode.fillErase=!mode.fillErase;
          }
        }
      ]
    }
    let buttonCount=0;
    function newButton(button){
      const size=sizes.bottomBar/2;
      const padding=dpr;
      const bPos=new Vec(ui.w-size/2,ui.h-(buttonCount+5.5)*size);
      
      const b=new BoxNode(
        `${bPos.x}px`,
        `${bPos.y}px`
      );
      
      b.w=`${size-padding*2}px`;
      b.h=`${size-padding*2}px`;
      
      b.style=`rounded/radius:0.02,fillColor:${Color.white().toHex()},textColor:${Color.rgb(0.2,0.2,0.2).toHex()}`;
      b.clickable=true;
      
      b.activeStyle=b.style+`,fillColor:${theme.active.toHex()}`;
      b.text=button.alt??button.name;
      b.onclicks={
        "startend":(p,id)=>{
          if(buttonDisableTimer>0)return;
          if(button.func==undefined)return;
          button.func(p,id);
          if(button.indicate!=undefined){
            if(mode[button.indicate]){
              b.active=true;
            }else{
              b.active=false;
            }
          }
          ui.draw();
        }
      };
      if(button.indicate!=undefined){
        if(mode[button.indicate]){
          b.active=true;
        }else{
          b.active=false;
        }
      }
      sideButtons[button.name]=ui.add(b);
      buttonCount++;
    }
    for(const b of buttons){
      newButton(b);
    }
  }
}
function removeSideButtons(){
  for(const bid in sideButtons){
    ui.delete(sideButtons[bid]);
  }
  sideButtons={};
}
function transform(type){
  const from=layers[drawing.currentLayer];
  let to=new Map();
  let requestResize;
  switch(type){
    case "hmir":
      from.forEach((color,stringPos)=>{
        const pos=Vec.fromString(stringPos);
        const flippedPos=new Vec(
          Math.floor(-(pos.x-drawing.size.x/2)+drawing.size.x/2),
          pos.y
        );
        to.set(flippedPos.toString(),color);
      });
      break;
    case "vmir":
      from.forEach((color,stringPos)=>{
        const pos=Vec.fromString(stringPos);
        const flippedPos=new Vec(
          pos.x,
          Math.floor(-(pos.y-drawing.size.y/2)+drawing.size.y/2)
        );
        to.set(flippedPos.toString(),color);
      });
      break;
    case "rotccw":
      const w=drawing.size.x;
      const h=drawing.size.y;
      const offsetX=(w-h)/2;
      const offsetY=(h-w)/2;
      
      from.forEach((color,stringPos)=>{
        const pos=Vec.fromString(stringPos);
      
        const rotatedPos=new Vec(
          offsetX+pos.y,
          offsetY+w-1-pos.x
        ).floorInPlace();
      
        to.set(rotatedPos.toString(),color);
      });
      break;
    case "rotcw": {
      const w=drawing.size.x;
      const h=drawing.size.y;
      const offsetX=(w-h)/2;
      const offsetY=(h-w)/2;
      
      from.forEach((color,stringPos)=>{
        const pos=Vec.fromString(stringPos);
      
        const rotatedPos=new Vec(
          offsetX+h-1-pos.y,
          offsetY+pos.x
        ).floorInPlace();
        
        to.set(rotatedPos.toString(),color);
      });
      break;
    }
  }
  if(to.size>0){
    from.forEach((color,stringPos)=>{
      const pos=Vec.fromString(stringPos);
      changePixel(pos,undefined);
    });
    to.forEach((color,stringPos)=>{
      const pos=Vec.fromString(stringPos);
      changePixel(pos,color);
    });
    if(layersHistory[drawing.currentLayer].length>=undoLimit)layersHistory[drawing.currentLayer].splice(0,1);
    layersHistory[drawing.currentLayer].push(new Map(beforeChanged));
    beforeChanged.clear();
    changePixels();
    layersRedo[drawing.currentLayer]=[];
    tryCache();
  }
}
async function resizeCanvas(to,dir){
  disablePixelChangeTimer=Infinity;
  
  backgroundCache=undefined;
  cachingBackground=false;
  clearChangePixelBuffer();
  
  dir.addInPlace(Vec.square(1)).divInPlace(2);
  const transform=Vec.floor(new Vec(
    (to.x-drawing.size.x)*dir.x,
    (to.y-drawing.size.y)*dir.y
  ));
  drawing.size=to;
  
  for(let i=0;i<layers.length;i++){
    drawing.currentLayer=i;
    cachedCanvas[i].width=drawing.size.x;
    cachedCanvas[i].height=drawing.size.y;
    cached=false;
    clearCache(i);
    
    const transformed=new Map();
    layers[drawing.currentLayer].forEach((color,stringPos)=>{
      const pos=Vec.add(Vec.fromString(stringPos),transform);
      transformed.set(pos.toString(),color);
    });
    
    layers[drawing.currentLayer]=new Map(transformed);
    layers[drawing.currentLayer].forEach((color,stringPos)=>{
      const pos=Vec.fromString(stringPos);
      cacheChanged.set(pos,color);
    });
    
    if(layersHistory[i]!=undefined){
      const transformedHistory=[];
      for(let j=0;j<layersHistory[i].length;j++){
        const u=layersHistory[i][j];
        transformedHistory[j]=new Map();
        u.forEach((color,stringPos)=>{
          const pos=Vec.add(Vec.fromString(stringPos),transform);
          transformedHistory[j].set(pos.toString(),color);
        });
      }
      
      layersHistory[i]=transformedHistory;
    }
    
    if(layersRedo[i]!=undefined){
      const transformedRedo=[];
      for(let j=0;j<layersRedo[i].length;j++){
        const u=layersRedo[i][j];
        transformedRedo[j]=new Map();
        u.forEach((color,stringPos)=>{
          const pos=Vec.add(Vec.fromString(stringPos),transform);
          transformedRedo[j].set(pos.toString(),color);
        });
      }
      
      layersRedo[i]=transformedRedo;
    }
    
    await cacheCanvas();
  }
  
  disablePixelChangeTimer=0;
}
function clearCache(i){
  cache[i]=undefined;
  Draw.channel("cache"+drawing.currentLayer);
  Draw.clearRect(0,0,drawing.size.x,drawing.size.y);
}

function clearChangePixelBuffer(){
  changed.clear();
  cacheChanged.clear();
  beforeChanged.clear();
}
function initUI(){
  initBottomBar();
  updateButtons();
  
  initColorBar();
  updateColorPicker();
  initLayerUI();
  updateLayerUI();
  
  initPalette();
  updatePalette();
  
  initPaletteBlocker();
}
initUI();
function openPopup(name){
  const bg=new BoxNode(0.5,0.5);
  bg.w=1;
  bg.h=1;
  bg.style=`normal/fillColor:${Color.rgba(0,0,0,0.75).toHex()}`;
  bg.onclick=()=>{
    closePopup();
    ui.clearTouches();
  };
  bg.clickable=true;
  bg.clickableZ=1;
  ui.add(bg);
  popup.push(bg);
  const popupBg=new BoxNode(0.5,0.5);
  popupBg.w=0.8;
  popupBg.h=0.7;
  popupBg.style=`rounded/radius:0.03,fillColor:${Color.gray(0.9).toHex()}`;
  popupBg.z=0.99;
  ui.add(popupBg);
  popup.push(popupBg);
  {
    const cb=new ClickBlocker(0.5,0.5);
    cb.w=1;
    cb.h=1;
    ui.addClickBlocker(cb);
  }
  
  if(name==="color"){
    
    const origin=new Vec(ui.w/2,ui.h*5.5/10);
    function newSlider(key,y,w,g=[]){
      const s=new BoxNode();
      s.x=`${origin.x}px`;
      s.y=`${y}px`;
      s.w=`${w}px`;
      s.h=`${sizes.inputHeight}px`;
      s.z=2;
      const rect=s.getBox(ui);
      const hand=Utils.clone(s);
      hand.x=`${rect.x+colorPicker[key]*rect.w}px`;
      hand.w=`${sizes.inputHeight/2}px`;
      hand.z=2.1;
      hand.style=`normal/border,borderWidth:${dpr/2},borderColor:${Color.gray(0.9).toHex()}`;
      s.handId=ui.add(hand);
      s.tid=undefined;
      
      s.clickable=true;
      
      s.key=key;
      s.moveSlider=(value)=>{
        colorPicker[s.key]=value;
        const h=ui.find(s.handId);
        if(h!=undefined){
          h.x=`${rect.x+value*rect.w}px`;
        }
      }
      
      s.onclicks={
        "move":(p,id)=>{
          if(id===s.tid){
            const value=Mathk.clamp((p.x-rect.x)/rect.w,0,1);
            s.moveSlider(value);
            updateColorPicker();
            updateColorPickerUI();
          }
        }
      }
      s.onclicks.start=(p,id)=>{
        s.tid=id;
        s.onclicks.move(p,id);
      }
      
      colorPicker["sliders-"+key]=ui.add(s);
      
      const tas=ui.findTouchAreas(s.id);
      for(const ta of tas){
        if(ta.state==="move"){
          ta.x=0.5;
          ta.y=0.5;
          ta.w=1;
          ta.h=1;
          ta.z=999;
        }
      }
      
      s.g=g;
      s.setGradient=()=>{
        const gradient=uidrawer.ctx.createLinearGradient(rect.x,rect.y,rect.x+rect.w,rect.y);
        for(let i=0;i<s.g.length;i++){
          gradient.addColorStop(i/(s.g.length-1),s.g[i]);
        }
        s.fillColor=gradient;
      }
      s.setGradient();
      
      popup.push(s);
      popup.push(hand);
      
      return s;
    }
    const sliderWidth=sizes.colorSquare+sizes.colorSliderWidth;
    
    const sSlider=newSlider("s",origin.y,sliderWidth);
    const lSlider=newSlider("l",origin.y+sizes.inputHeight*2,sliderWidth);
    
    const lastSliderRect=lSlider.getBox(ui);
    
    const colorSquare=new BoxNode(0.5,`${origin.y-sizes.colorSquare+sizes.inputHeight}px`);
    colorSquare.x=`${colorSquare.getBox(ui).xc-sizes.colorSliderWidth/2}px`;
    colorSquare.w=`${sizes.colorSquare}px`;
    colorSquare.h=`${sizes.colorSquare}px`;
    colorSquare.style="normal/";
    colorSquare.z=2;
    const rect=colorSquare.getBox(ui);
    const gradient=uidrawer.ctx.createLinearGradient(rect.x,rect.y,rect.x+rect.w,rect.y);
    gradient.addColorStop(0,"white");
    gradient.addColorStop(1,Color.hslToRgb(colorPicker.h,1,0.5).toHex());
    colorSquare.fillColor=gradient;
    const darkGadient=uidrawer.ctx.createLinearGradient(rect.x,rect.y,rect.x,rect.y+rect.h);
    for(let i=0;i<=10;i++){
      darkGadient.addColorStop(i/10,Color.rgba(0,0,0,i/10).toHex());
    }
    const darkColorSquare=Utils.clone(colorSquare);
    darkColorSquare.fillColor=darkGadient;
    
    colorSquare.clickable=true;
    colorSquare.onclicks={
      "start":(p,id)=>{
        colorPicker.tid=id;
      }
    }
    
    const colorSlider=new BoxNode();
    colorSlider.x=`${colorSquare.getBox(ui).x+colorSquare.getBox(ui).w+sizes.colorSliderWidth}px`;
    colorSlider.y=colorSquare.y;
    colorSlider.w=`${sizes.colorSliderWidth-dpr*2}px`;
    colorSlider.h=`${sizes.colorSquare}px`;
    colorSlider.style="normal/";
    colorSlider.z=2
    colorSlider.align=1;
    const csRect=colorSlider.getBox(ui);
    const hueGradient=uidrawer.ctx.createLinearGradient(csRect.x,csRect.y,csRect.x,csRect.y+csRect.h);
    const hueSteps=100;
    for(let i=0;i<=hueSteps;i++){
      hueGradient.addColorStop(i/hueSteps,Color.hslToRgb(i/hueSteps,1,0.5).toHex());
    }
    colorSlider.fillColor=hueGradient;
    colorSlider.clickable=true;
    colorSlider.onclicks={
      "start":(p,id)=>{
        colorPicker.thid=id;
      }
    }
    
    colorPicker.id=ui.add(colorSquare);
    popup.push(colorSquare);
    ui.add(darkColorSquare);
    popup.push(darkColorSquare);
    colorPicker.hid=ui.add(colorSlider);
    popup.push(colorSlider);
    
    const hexInput=new BoxNode();
    hexInput.x=`${rect.x+rect.w/2}px`;
    hexInput.y=`${rect.y+rect.h+sizes.inputHeight/2}px`;
    hexInput.w=`${rect.h}px`;
    hexInput.h=`${sizes.inputHeight}px`;
    hexInput.baseline=-1;
    hexInput.textInput=true;
    hexInput.fillColor=Color.gray(0.95).toHex();
    hexInput.z=2;
    hexInput.style=`normal/textColor:black,border,borderWidth:${dpr/2},borderColor:${Color.gray(0.75).toHex()},borderType:bottom`;
    hexInput.focusStyle=hexInput.style+`,borderColor:${theme.active.toHex()},borderType:all`;
    hexInput.textInputAutocapitalize=false;
    
    hexInput.onInput=(hex)=>{
      if(Color.validHex(hex)){
        const rgb=Color.hex(hex);
        const hsl=rgb.toHsl();
        
        colorPicker.h=hsl.h;
        colorPicker.s=hsl.s;
        colorPicker.l=hsl.l;
        colorPicker.r=rgb.r;
        colorPicker.g=rgb.g;
        colorPicker.b=rgb.b;
        updateColorPickerUI();
        updateColorPickerUIHue();
      }
    };
    
    popup.push(hexInput);
    colorPicker.hexId=ui.add(hexInput);
    
    const addButton=new BoxNode();
    addButton.w=`${sizes.colorSquare/3}px`;
    addButton.h=`${sizes.inputHeight*2}px`;
    addButton.x=`${ui.w/2}px`;
    addButton.y=`${lastSliderRect.y+sizes.inputHeight*3}px`;
    addButton.z=2;
    addButton.clickable=true;
    addButton.style=`rounded/radius:0.02,fillColor:${Color.gray(0.95).toHex()},textColor:black`;
    
    addButton.activeStyle=addButton.style+`,fillColor:${theme.active.toHex()}`;
    addButton.text="add";
    addButton.onclicks={
      "startend":()=>{
        palette[colorPicker.palGroup].colors.splice(colorPicker.palSlot+1,0,colorPickerColor());
        colorPicker.palSlot++;
        if(Number.isNaN(colorPicker.palSlot)){
          colorPicker.palSlot=0;
        }
        updateColorPickerUIGroup();
      }
    };
    
    const moveButton=Utils.clone(addButton);
    moveButton.x=`${ui.w/2-sizes.colorSquare/3}px`;
    moveButton.text="move";
    moveButton.onclicks={
      "start":(p,id,_,ta)=>{
        const rect=ta.node.getBox(ui);
        radialMenu(new Vec(rect.x+rect.w/2,rect.y+rect.h/2),id,true,0,
          {
            name:"<-",
            func:()=>{
              if(colorPicker.palSlot>0){
                const p=palette[colorPicker.palGroup].colors;
                [p[colorPicker.palSlot],p[colorPicker.palSlot-1]]
                =[p[colorPicker.palSlot-1],p[colorPicker.palSlot]];
                colorPicker.palSlot--;
                updateColorPickerUIGroup(true);
              }
            }
          },
          {
            name:"->",
            func:()=>{
              const p=palette[colorPicker.palGroup].colors;
              if(colorPicker.palSlot<p.length-1){
                [p[colorPicker.palSlot],p[colorPicker.palSlot+1]]
                =[p[colorPicker.palSlot+1],p[colorPicker.palSlot]];
                colorPicker.palSlot++;
                updateColorPickerUIGroup(true);
              }
            }
          }
        );
      }
    };
    const saveButton=Utils.clone(addButton);
    saveButton.x=`${ui.w/2+sizes.colorSquare/3}px`;
    saveButton.text="save";
    saveButton.onclicks={
      "startend":()=>{
        palette[colorPicker.palGroup].colors[colorPicker.palSlot]=colorPickerColor();
        colorPicker.lastSlot=-1;
        updateColorPickerUIGroup();
      }
    };
    
    addButton.baseline=1;
    addButton.h=`${sizes.inputHeight*1.5}px`;
    const deleteButton=Utils.clone(addButton);
    deleteButton.baseline=-1;
    deleteButton.text="delete";
    deleteButton.onclicks={
      "startend":()=>{
        palette[colorPicker.palGroup].colors.splice(colorPicker.palSlot,1);
        colorPicker.palSlot--;
        updateColorPickerUIGroup();
      }
    };
    
    ui.add(addButton);
    popup.push(addButton);
    ui.add(deleteButton);
    popup.push(deleteButton);
    ui.add(moveButton);
    popup.push(moveButton);
    ui.add(saveButton);
    popup.push(saveButton);
    
    updateColorPicker();
    
    popupBg.w=(rect.w*1.6)/ui.w;
    popupBg.h=(lastSliderRect.y+sizes.inputHeight*9-rect.y)/ui.h;
  }
  if(name==="settings"){
    const buttons=[
      {
        type:"label",
        name:"transform"
      },
      {
        name:"hmir",
        alt:"horizontal mirror",
        func:()=>{
          transform("hmir");
          togglePopup("settings");
          print("mirrored horizontally");
        }
      },
      {
        name:"vmir",
        alt:"vertical mirror",
        func:()=>{
          transform("vmir");
          togglePopup("settings");
          print("mirrored vertically");
        }
      },
      {
        name:"rotccw",
        alt:"rotate 90° counterclockwise",
        func:()=>{
          transform("rotccw");
          togglePopup("settings");
          print("rotated 90° CCW");
        }
      },
      {
        name:"rotcw",
        alt:"rotate 90° clockwise",
        func:()=>{
          transform("rotcw");
          togglePopup("settings");
          print("rotated 90° CW");
        }
      },
      {
        name:"resize",
        alt:"resize canvas",
        func:()=>{
          togglePopup("resize");
        }
      },
      {
        type:"label",
        name:"export"
      },
      {
        name:"export",
        alt:"export",
        func:()=>{
          togglePopup("export");
        }
      }
    ];
    
    
    const padding=dpr*3;
    const size=new Vec(
      ui.w*popupBg.w/2,
      dpr*20
    );
    
    const paddedSize=Vec.sub(size,Vec.square(padding));
    let labels=0;
    for(const b of buttons){
      if(b.type!=undefined&&b.type==="label"){
        labels++;
      }
    }
    const labelHeight=dpr*5;
    const originY=ui.h/2-Math.ceil((buttons.length-labels)/2)*size.y/2-labels*labelHeight*0.75;
    let lastY=originY;
    let prev="";
    for(let i=0;i<buttons.length;i++){
      const button=buttons[i];
      
      if(button.type!=undefined&&button.type==="label"){
        const bPos=new Vec(
          ui.w/2,
          lastY-size.y/2+labelHeight*0.5+padding/2
        );
        lastY=bPos.y+size.y-labelHeight*1.5+padding/2;
        prev="label";
        const b=new BoxNode();
        b.x=`${bPos.x}px`;
        b.y=`${bPos.y}px`;
        b.w=`${size.x*2}px`;
        b.h=`${labelHeight}px`;
        b.z=2;
        b.style=`normal/textColor:black,fillColor:${Color.gray(0.95).toHex()}`;
        b.text=button.alt??button.name;
        
        ui.add(b);
        popup.push(b);
      }else{
        const lr=prev==="lbutton"?(1):(-1);
        let nextType;
        if(buttons[i+1]!=undefined){
          if(buttons[i+1].type==undefined){
            nextType="button";
          }else{
            nextType=buttons[i+1].type;
          }
        }
        const bPos=new Vec(
          ui.w/2+(size.x/2*(lr)),
          lastY
        );
        
        if(prev==="lbutton"||nextType==="label"){
          lastY=bPos.y+size.y;
        }
        if(
          (prev==="rbutton"&&nextType==="label")
          ||
          (prev==="label"&&nextType==="label")
          ||
          (nextType==undefined)
        ){
          bPos.x=ui.w/2;
        }
        
        prev=lr===1?("rbutton"):("lbutton");
        
        const b=new BoxNode();
        b.x=`${bPos.x}px`;
        b.y=`${bPos.y}px`;
        b.w=`${paddedSize.x}px`;
        b.h=`${paddedSize.y}px`;
        b.z=2;
        b.clickable=true;
        b.style=`normal/radius:0.02,fillColor:${Color.gray(0.95).toHex()},textColor:black`;
        
        b.text=button.alt??button.name;
        b.onclicks={
          "startend":()=>{
            if(popupButtonDisableTimer<=0){
              button.func();
            }
          }
        }
        
        ui.add(b);
        popup.push(b);
      }
    }
    popupBg.w=(popupBg.w*ui.w+padding)/ui.w;
    popupBg.h=(lastY-originY+size.y+padding)/ui.h;
  }
  if(name==="export"){
    const bHeight=dpr*20;
    const originY=ui.h/2-sizes.exportDisplaySize/2-bHeight/2-sizes.inputHeight;
    const bSize=Vec.square(sizes.exportDisplaySize);
    const b=new BoxNode();
    const bPos=new Vec(
      ui.w/2,
      originY+bSize.y/2
    );
    b.x=`${bPos.x}px`;
    b.y=`${bPos.y}px`;
    b.w=`${bSize.x}px`;
    b.h=`${bSize.y}px`;
    b.z=2;
    const rect=b.getBox(ui);
    
    const exportCanvas=document.createElement("canvas");
    exportCanvas.width=drawing.size.x;
    exportCanvas.height=drawing.size.y;
    const ectx=exportCanvas.getContext("2d");
    ectx.imageSmoothingEnabled=false;
    for(let i=0;i<layers.length;i++){
      const c=cache[i];
      if(c!=undefined){
        ectx.drawImage(c,0,0);
      }
    }
    createBitmap(exportCanvas).then((img)=>{
      b.image=backgroundCache;
      b.imageOverlay=img;
      toExport=img;
      ui.draw();
    });
    
    const buttons=[
      {
        name:"cancel",
        func:()=>{
          togglePopup("settings");
        }
      },
      {
        name:"download",
        func:()=>{
          exportCanvas.toBlob(blob=>{
            const url=URL.createObjectURL(blob);
            const a=document.createElement("a");
            a.href=url;
            a.download=`${exportName}.png`;
            a.click();
            URL.revokeObjectURL(url);
          },"image/png");
          print("exporting...");
          togglePopup("export");
        }
      }
    ];
    
    const nameInput=new BoxNode();
    nameInput.x=`${rect.x+rect.w/2}px`;
    nameInput.y=`${rect.y+rect.h+sizes.inputHeight/2}px`;
    nameInput.w=`${rect.h}px`;
    nameInput.h=`${sizes.inputHeight}px`;
    nameInput.baseline=-1;
    nameInput.textInput=true;
    nameInput.fillColor=Color.gray(0.95).toHex();
    nameInput.z=2;
    nameInput.style=`normal/textColor:black,border,borderWidth:${dpr/2},borderColor:${Color.gray(0.75).toHex()},borderType:bottom`;
    nameInput.focusStyle=nameInput.style+`,borderColor:${theme.active.toHex()},borderType:all`;
    nameInput.text=exportName;
    nameInput.textInputAutocapitalize=false;
    
    nameInput.onInput=(name)=>{
      exportName=name;
    };
    
    let bRect;
    
    for(let i=0;i<buttons.length;i++){
      const button=buttons[i];
      
      const bPos=new Vec(
        ui.w/2+rect.w/4*(i===0?(-1):(1)),
        rect.y+rect.w+bHeight+sizes.inputHeight
      );
      const b=new BoxNode();
      b.x=`${bPos.x}px`;
      b.y=`${bPos.y}px`;
      b.w=`${rect.w/2}px`;
      b.h=`${bHeight}px`;
      b.z=2;
      b.clickable=true;
      b.style=`rounded/radius:0.02,fillColor:${Color.gray(0.95).toHex()},textColor:black`;
      
      b.activeStyle=b.style+`,fillColor:${theme.active.toHex()}`;
      b.text=button.alt??button.name;
      b.onclicks={
        "startend":()=>{
          if(popupButtonDisableTimer<=0){
            button.func();
          }
        }
      }
      
      ui.add(b);
      popup.push(b);
      
      bRect=b.getBox(ui);
    }
    ui.add(nameInput);
    popup.push(nameInput);
    
    ui.add(b);
    popup.push(b);
    
    popupBg.h=((bRect.y+bRect.h)-originY+sizes.inputHeight)/ui.h;
  }
  if(name==="resize"){
    const bHeight=dpr*20;
    const bSize=Vec.square(sizes.inputHeight*2);
    const originY=ui.h/2-bSize.y/2-sizes.inputHeight*2.5;
    
    const center=new Vec(ui.w/2,originY+bSize.y/2);
    
    function newButton(rPos){
      const b=new BoxNode();
      const bPos=new Vec(
        center.x+rPos.x*bSize.x,
        center.y+rPos.y*bSize.y
      );
      b.x=`${bPos.x}px`;
      b.y=`${bPos.y}px`;
      b.w=`${bSize.x}px`;
      b.h=`${bSize.y}px`;
      b.z=2;
      b.clickable=true;
      b.dir=rPos;
      b.style=`rounded/radius:0.01,textColor:black`;
      b.activeStyle=b.style+`,fillColor:${theme.active.toHex()},textColor:white`;
      switch(rPos.toString()){
        case "0,0":
          b.text="◯";
          break;
        case "1,0":
          b.text="→";
          break;
        case "1,1":
          b.text="↘";
          break;
        case "0,1":
          b.text="↓";
          break;
        case "-1,1":
          b.text="↙";
          break;
        case "-1,0":
          b.text="←";
          break;
        case "-1,-1":
          b.text="↖";
          break;
        case "0,-1":
          b.text="↑";
          break;
        case "1,-1":
          b.text="↗";
          break;
      }
      
      b.onclicks={
        "startend":()=>{
          resizeDir=new Vec(b.dir.x,b.dir.y);
          for(const d in resizeButtons){
            const dir=Vec.fromString(d);
            const rbid=resizeButtons[d];
            const rb=ui.find(rbid);
            if(rb!=undefined){
              rb.active=(resizeDir.x===rb.dir.x)&&(resizeDir.y===rb.dir.y);
            }
          }
          ui.draw();
        }
      }
      if((resizeDir.x===rPos.x)&&(resizeDir.y===rPos.y)){
        b.active=true;
      }
      resizeButtons[rPos.toString()]=ui.add(b);
      popup.push(b);
    }
    
    
    const buttons=[
      {
        name:"cancel",
        func:()=>{
          togglePopup("settings");
        }
      },
      {
        name:"confirm",
        func:()=>{
          resizeAmount.x=Number(resizeAmount.x);
          resizeAmount.y=Number(resizeAmount.y);
          if(Number.isFinite(resizeAmount.x)
          &&
          Number.isFinite(resizeAmount.y)){
            resizeCanvas(resizeAmount,Vec.mul(resizeDir,-1));
            print(`resized to ${resizeAmount.x}x${resizeAmount.y}`);
          }else{
            print("resize fail: input is not a number");
          }
          togglePopup("resize");
        }
      }
    ];
    
    resizeAmount=new Vec(drawing.size.x,drawing.size.y);
    
    const widthInput=new BoxNode();
    widthInput.x=`${center.x-bSize.x/4}px`;
    widthInput.y=`${center.y+bSize.y+sizes.inputHeight*2.5}px`;
    widthInput.w=`${bSize.x*1.5}px`;
    widthInput.h=`${sizes.inputHeight}px`;
    widthInput.baseline=0;
    widthInput.align=1;
    widthInput.textInput=true;
    widthInput.fillColor=Color.gray(0.95).toHex();
    widthInput.z=2;
    widthInput.style=`normal/textColor:black,border,borderWidth:${dpr/2},borderColor:${Color.gray(0.75).toHex()},borderType:bottom`;
    widthInput.focusStyle=widthInput.style+`,borderColor:${theme.active.toHex()},borderType:all`;
    widthInput.text=resizeAmount.x;
    widthInput.onInput=(n)=>{
      resizeAmount.x=n;
    }
    
    const heightInput=Utils.clone(widthInput);
    heightInput.x=`${center.x+bSize.x/4}px`;
    heightInput.align=-1;
    heightInput.text=resizeAmount.y;
    heightInput.onInput=(n)=>{
      resizeAmount.y=n;
    }
    
    let bRect;
    let leftMost=Infinity;
    let rightMost=-Infinity;
    
    for(let i=0;i<buttons.length;i++){
      const button=buttons[i];
      
      const bPos=new Vec(
        ui.w/2+bSize.x*3/4*(i===0?(-1):(1)),
        center.y+bSize.y+bHeight+sizes.inputHeight*2.5
      );
      leftMost=Math.min(bPos.x);
      rightMost=Math.max(bPos.y);
      const b=new BoxNode();
      b.x=`${bPos.x}px`;
      b.y=`${bPos.y}px`;
      b.w=`${bSize.x*3/2}px`;
      b.h=`${bHeight}px`;
      b.z=2;
      b.clickable=true;
      b.style=`rounded/radius:0.02,fillColor:${Color.gray(0.95).toHex()},textColor:black`;
      
      b.activeStyle=b.style+`,fillColor:${theme.active.toHex()}`;
      b.text=button.alt??button.name;
      b.onclicks={
        "startend":()=>{
          if(popupButtonDisableTimer<=0){
            button.func();
          }
        }
      }
      
      ui.add(b);
      popup.push(b);
      
      bRect=b.getBox(ui);
    }
    const hRect=heightInput.getBox(ui);
    const xSign=new BoxNode();
    xSign.x=`${hRect.x}px`;
    xSign.y=`${(hRect.y+hRect.h/2)}px`;
    xSign.w=`${hRect.h}px`;
    xSign.h=`${hRect.h}px`;
    xSign.align=1;
    xSign.style="none/textColor:black";
    xSign.text="x";
    xSign.z=2;
    
    ui.add(xSign);
    popup.push(xSign);
    
    resizeButtons={};
    resizeDir=new Vec(0,0);
    for(const d of Mathk.d8){
      newButton(d);
    }
    newButton(new Vec(0,0));
    
    ui.add(widthInput);
    popup.push(widthInput);
    ui.add(heightInput);
    popup.push(heightInput);
    
    popupBg.h=((bRect.y+bRect.h+bSize.y)-originY+sizes.inputHeight)/ui.h;
    popupBg.w=(rightMost-leftMost)/ui.w;
  }
  if(name==="deleteLayer"){
    const width=ui.w/4*2;
    const height=width/1.5;
    const bHeight=height/2.5;
    const padding=dpr*3;
    const box=new BoxNode(0.5,0.5);
    box.w=`${width}px`;
    box.h=`${height}px`;
    const rect=box.getBox(ui);
    
    const text=new BoxNode();
    text.z=2;
    text.x=`${ui.w/2}px`;
    text.y=`${rect.y}px`;
    text.baseline=-1;
    text.w=`${rect.w}px`;
    text.h=`${height-bHeight}px`;
    text.style="none/textColor:black";
    text.text="delete this layer? this cant be undone";
    
    ui.add(text);
    popup.push(text);
    
    const cancel=new BoxNode();
    cancel.z=2;
    cancel.x=`${rect.x+rect.w/4+padding/3}px`;
    cancel.y=`${rect.y+rect.h-bHeight/2}px`;
    cancel.w=`${rect.w/2-padding}px`;
    cancel.h=`${bHeight-padding}px`;
    cancel.style="rounded/radius:0.04,textColor:black";
    cancel.text="cancel";
    cancel.clickable=true;
    cancel.onclicks={
      "startend":()=>{
        togglePopup("deleteLayer");
      }
    };
    
    const confirm=Utils.clone(cancel);
    confirm.x=`${rect.x+rect.w-rect.w/4-padding/3}px`;
    confirm.text="delete";
    confirm.onclicks={
      "startend":()=>{
        deleteLayer(drawing.currentLayer);
        togglePopup("deleteLayer");
      }
    };
    
    ui.add(cancel);
    popup.push(cancel);
    
    ui.add(confirm);
    popup.push(confirm);
    
    popupBg.h=(rect.h)/ui.h;
    popupBg.w=(rect.w)/ui.w;
  }
  
  {
    const cb=new ClickBlocker(0.5,0.5);
    cb.w=popupBg.w;
    cb.h=popupBg.h
    cb.z=1;
    ui.addClickBlocker(cb);
  }
  updateColorPickerUI();
  updateColorPickerUIGroup(true);
}
function colorPickerColor(){
  return Color.rgb(colorPicker.r,colorPicker.g,colorPicker.b);
}
function initColorBar(){
  const b=new BoxNode(0,0);
  b.w=`${ui.w}px`;
  b.h=`${dpr}px`;
  b.align=-1;
  b.baseline=-1;
  b.z=3;
  colorPicker.colorBarId=ui.add(b);
}
function updateColorPicker(){
  const rgb=Color.hslToRgb(colorPicker.h,colorPicker.s,colorPicker.l);
  colorPicker.r=rgb.r;
  colorPicker.g=rgb.g;
  colorPicker.b=rgb.b;
  
  const colorBar=ui.find(colorPicker.colorBarId);
  if(colorBar!=undefined){
    colorBar.fillColor=colorPickerColor().toHex();
  }
  
  if(colorPicker.hexId==undefined||ui.find(colorPicker.hexId)==undefined)return;
  const hexInput=ui.find(colorPicker.hexId);
  hexInput.text=colorPickerColor().toHex().slice(1);
}
function updateColorPickerUI(){
  if(colorPicker.pointer==undefined){
    const circle=new BoxNode();
    circle.w=0;
    circle.h=0;
    circle.z=3;
    ui.add(circle);
    colorPicker.pointer=circle;
  }
  
  if(colorPicker.id&&ui.find(colorPicker.id)){
    colorPicker.pointer.style=`circle/border,borderColor:${Color.gray(0.9).toHex()},borderWidth:2`;
    const colorSquare=ui.find(colorPicker.id);
    const circle=colorPicker.pointer;
    const rect=colorSquare.getBox(ui);
    const hsv=Color.hslToHsv(colorPicker.h,colorPicker.s,colorPicker.l);
    const pos=new Vec(hsv.s,hsv.v);
    circle.x=`${rect.x+rect.w*pos.x}px`;
    circle.y=`${rect.y+rect.h-rect.h*pos.y}px`;
    circle.w="20px";
    circle.h="w1";
    circle.fillColor=colorPickerColor().toHex();
  }
  updateColorPickerUISlider();
  updateColorPickerUIGroup();
  ui.draw();
}
function updateColorPickerUISlider(){
  const sSlider=ui.find(colorPicker["sliders-s"]);
  
  if(sSlider!=undefined){
    const s=sSlider;
    s.moveSlider(colorPicker.s);
    s.g=[
      Color.hslToRgb(colorPicker.h,0,colorPicker.l).toHex(),
      Color.hslToRgb(colorPicker.h,1,colorPicker.l).toHex()
    ];
    s.setGradient();
    const h=ui.find(s.handId);
    if(h!=undefined){
      h.fillColor=colorPickerColor().toHex();
    }
  }
  
  const lSlider=ui.find(colorPicker["sliders-l"]);
  
  if(lSlider!=undefined){
    const s=lSlider;
    s.moveSlider(colorPicker.l);
    
    s.g=[];
    const res=60;
    for(let i=0;i<=res;i++){
      s.g.push(Color.hslToRgb(colorPicker.h,colorPicker.s,i/res).toHex());
    }
    s.setGradient();
    const h=ui.find(s.handId);
    if(h!=undefined){
      h.fillColor=colorPickerColor().toHex();
    }
  }
}
function updateColorPickerUIGroup(force=false){
  if((!force)&&colorPicker.lastGroup===colorPicker.palGroup&&colorPicker.lastSlot===colorPicker.palSlot)return;
  const lSlider=ui.find(colorPicker["sliders-l"]);
  if(lSlider==undefined)return;
  const lSliderRect=lSlider.getBox(ui);
  colorPicker.lastGroup=colorPicker.palGroup;
  colorPicker.lastSlot=colorPicker.palSlot;
  const colors=palette[colorPicker.palGroup].colors;
  const origin=new Vec(ui.w/2-sizes.colorSquare/1.5,lSliderRect.y+sizes.inputHeight*5);
  const width=(ui.w/2+sizes.colorSquare/1.5)-origin.x;
  for(const c of colorGroupUI){
    ui.delete(c.id);
  }
  colorGroupUI=[];
  for(let i=0;i<colors.length;i++){
    const c=colors[i];
    const s=new BoxNode();
    s.align=-1;
    s.baseline=0;
    s.x=`${origin.x+width*i/colors.length}px`;
    
    s.y=`${origin.y+sizes.inputHeight}px`;
    s.w=`${width/colors.length}px`;
    s.h=colorPicker.palSlot===i?
    `${sizes.inputHeight*1.5}px`:
    `${sizes.inputHeight*2}px`;
    s.z=2;
    s.fillColor=c.toHex();
    s.clickable=true;
    s.onclicks={
      "startend":()=>{
        if(colorPicker.palSlot===i){
          copySelectedColor();
        }else{
          colorPicker.palSlot=i;
          updateColorPickerUIGroup(true);
        }
      }
    }
    
    colorGroupUI.push(s);
    ui.add(s);
    popup.push(s);
  }
  ui.draw();
}
function copySelectedColor(){
  const selected=palette[colorPicker.palGroup].colors[colorPicker.palSlot];
  const hsl=selected.toHsl();
  colorPicker.h=hsl.h;
  colorPicker.s=hsl.s;
  colorPicker.l=hsl.l;
  updateColorPicker();
  updateColorPickerUI();
  updateColorPickerUIHue();
  ui.draw();
}
function updateColorPickerUIHue(){
  if(colorPicker.huePointer==undefined){
    const square=new BoxNode();
    square.w=0;
    square.h=0;
    square.z=3;
    square.align=1;
    ui.add(square);
    colorPicker.huePointer=square;
  }
  
  if(colorPicker.hid&&ui.find(colorPicker.hid)){
    colorPicker.huePointer.style=`normal/border,borderColor:${Color.gray(0.9).toHex()},borderWidth:2`;
    const colorSlider=ui.find(colorPicker.hid);
    const square=colorPicker.huePointer;
    const rect=colorSlider.getBox(ui);
    square.x=`${rect.xc}px`;
    square.y=`${rect.y+rect.h*colorPicker.h}px`;
    square.w=`${rect.w}px`;
    square.h=`${4*dpr}px`;
    square.fillColor=Color.hslToRgb(colorPicker.h,1,0.5).toHex();
    const colorSquare=ui.find(colorPicker.id);
    const srect=colorSquare.getBox(ui);
    const gradient=uidrawer.ctx.createLinearGradient(srect.x,srect.y,srect.x+srect.w,srect.y);
    gradient.addColorStop(0,"white");
    gradient.addColorStop(1,Color.hslToRgb(colorPicker.h,1,0.5).toHex());
    colorSquare.fillColor=gradient;
    
  }
}
function closePopup(){
  for(const p of popup){
    ui.delete(p.id);
  }
  if(colorPicker.pointer!=undefined)colorPicker.pointer.style="none";
  if(colorPicker.huePointer!=undefined)colorPicker.huePointer.style="none";
  
  ui.clearClickBlocker();
  paletteBlocker=false;
  initPaletteBlocker();
  popup=[];
  mode.popup=null;
  buttonDisableTimer=150;
  updateButtons();
  updatePalette();
}
function togglePopup(name){
  if(mode.popup===null){
    mode.popup=name;
    openPopup(name);
  }else{
    if(mode.popup!==name){
      closePopup();
      mode.popup=name;
      openPopup(name);
    }else if(mode.popup===name){
      closePopup();
      mode.popup=null;
    }
  }
  popupButtonDisableTimer=150;
  colorPicker.lastGroup=-1;
  colorPicker.lastSlot=-1;
  ui.draw();
}

function initLayerUI(){
  const size=sizes.layerBar;
  
  const lbar=new BoxNode(0,1);
  lbar.align=-1;
  lbar.baseline=1;
  lbar.w=1;
  lbar.h=`${sizes.layerBar}px`;
  lbar.y=`${ui.h-sizes.bottomBar}px`;
  lbar.style=`normal/fillColor:${Color.rgb(0,0,0).toHex()}`;
  lbar.z=-1;
  
  const rbar=Utils.clone(lbar);
  rbar.z=-0.1;
  rbar.align=1;
  rbar.x=1;
  rbar.w=size*2/ui.w;
  
  ui.add(lbar);
  ui.add(rbar);
  
  const addb=new BoxNode();
  
  const padding=dpr*3;
  const paddedSize=size-padding;
  addb.w=`${paddedSize}px`;
  addb.h=addb.w;
  addb.style=`rounded/radius:0.02,fillColor:${Color.white().toHex()},textColor:${Color.rgb(0.2,0.2,0.2).toHex()}`;
  addb.clickable=true;
  
  addb.activeStyle=addb.style+`,fillColor:${theme.active.toHex()}`;
  
  const addbPos=new Vec(ui.w-size/2,ui.h-sizes.bottomBar-sizes.layerBar/2);
  addb.x=`${addbPos.x}px`;
  addb.y=`${addbPos.y}px`;
  
  addb.onclicks={
    "start":(p,id)=>{
      if(buttonDisableTimer>0)return;
      
      radialMenu(addbPos,id,true,-Math.PI/2,
        {
          name:"-",
          func:()=>{
            if(layers.length>1){
              if(layers[drawing.currentLayer].size===0){
                deleteLayer(drawing.currentLayer);
              }else{
                togglePopup("deleteLayer");
              }
            }
          }
        },
        {
          name:"+",
          func:()=>{
            newLayer(drawing.currentLayer+1);
          }
        }
      );
    }
  };
  addb.text="+ -";
  const movb=Utils.clone(addb);
  const movbPos=new Vec(ui.w-size*3/2,ui.h-sizes.bottomBar-sizes.layerBar/2);
  movb.x=`${movbPos.x}px`;
  movb.y=`${movbPos.y}px`;
  movb.onclicks={
    "start":(p,id)=>{
      if(buttonDisableTimer>0)return;
      
      radialMenu(movbPos,id,true,0,
        {
          name:"<-",
          func:()=>{
            if(drawing.currentLayer>0){
              swapLayer(drawing.currentLayer,drawing.currentLayer-1);
            }
          }
        },
        {
          name:"->",
          func:()=>{
            if(drawing.currentLayer<layers.length-1){
              swapLayer(drawing.currentLayer,drawing.currentLayer+1);
            }
          }
        }
      );
    }
  };
  movb.text="<->";
  
  ui.add(addb);
  ui.add(movb);
}
function updateLayersUISlide(){
  const padding=dpr*3;
  const size=sizes.layerBar;
  const paddedSize=size-padding;
  for(let i=0;i<layersUI.length;i++){
    const id=layersUI[i];
    const s=ui.find(id);
    if(s!=undefined){
      const x=(i+0.5)*size+layerSlider;
      s.x=`${x}px`;
      const o=ui.find(s.overlayId);
      const b=ui.find(s.borderId);
      
      o.x=s.x;
      b.x=s.x;
      ui.findTouchAreas(id).forEach(ta=>{
        ta.x=x/ui.w;
      });
    }
    layersUI[id]=undefined;
  }
}
function updateLayerUI(){
  const padding=dpr*3;
  const size=sizes.layerBar;
  const paddedSize=size-padding;
  for(let i=0;i<layers.length;i++){
    if(layersUI[i]==undefined){
      const s=new BoxNode();
      
      s.x=`${(i+0.5)*size+layerSlider}px`;
      s.y=`${ui.h-sizes.bottomBar-sizes.layerBar/2}px`;
      s.w=`${paddedSize}px`;
      s.h=s.w;
      s.z=-0.25;
      s.style=`normal/fillColor:white`;
      s.clickable=true;
      s.index=i;
      s.onclicks={
        "startend":(p,id,_,ta)=>{
          if(p.x>ui.w-size*2)return;
          const i=ta.node.index;
          if(drawing.currentLayer!==i){
            drawing.currentLayer=i;
            tryCache();
            updateLayerUI();
          }else{
            layersVisible[i]=!layersVisible[i];
            updateLayerUI();
          }
        },
        "start":(p,id)=>{
          if(p.x>ui.w-size*2)return;
          layerSliderId=id;
          layerSliderFrom=p.x;
        }
      }
      
      layersUI[i]=ui.add(s);
      
      const o=Utils.clone(s);
      o.style=`normal/fillColor:${Color.rgba(0,0,0,0.5).toHex()}`;
      o.clickable=false;
      o.z=-0.11;
      o.visible=false;
      s.overlayId=ui.add(o);
      
      const b=Utils.clone(s);
      b.w=`${paddedSize+dpr}px`;
      b.h=b.w;
      b.fillColor=Color.transparent();
      b.style=`rounded/radius:0.01,border,borderColor:${theme.white.toHex()},borderWidth:${dpr}`;
      b.clickable=false;
      b.z=-0.5;
      b.visible=false;
      s.borderId=ui.add(b);
    }
    
    const s=ui.find(layersUI[i]);
    
    if(s==undefined)continue;
    const x=(i+0.5)*size+layerSlider;
    s.x=`${x}px`;
    
    s.index=i;
    
    const o=ui.find(s.overlayId);
    const b=ui.find(s.borderId);
    
    o.x=s.x;
    b.x=s.x;
    
    ui.findTouchAreas(s.id).forEach(ta=>{
      ta.x=x/ui.w;
    });
    
    const rect=s.getBox(ui);
    if(true){
      if(backgroundCache!=undefined){
        s.image=backgroundCache;
      }
      s.imageOverlay=cache[i];
    }
    if(o!=undefined){
      o.visible=!layersVisible[i];
    }
    if(b!=undefined){
      b.visible=drawing.currentLayer===i;
    }
  }
  ui.draw();
}

function updateLayerInternals(){
  for(let i=0;i<cacheDrawers.length;i++){
    const c=cacheDrawers[i];
    c.channel=`cache${i}`;
    c.ctx=cachedCanvas[i].getContext("2d");
  }
}

function swapLayer(from,to){
  for(const e of [
    layers,
    cachedCanvas,
    cache,
    layersHistory,
    layersRedo,
    layersVisible
  ]){
    [e[to],e[from]]=[e[from],e[to]];
  }
  
  drawing.currentLayer=to;
  
  updateLayerInternals();
  updateLayerUI();
}
function newLayer(i=layers.length){
  layers.splice(i,0,new Map());
  cachedCanvas.splice(i,0,document.createElement("canvas"));
  cachedCanvas[i].width=drawing.size.x;
  cachedCanvas[i].height=drawing.size.y;
  cache.splice(i,0,undefined);
  layersHistory.splice(i,0,[]);
  layersVisible.splice(i,0,true);
  cacheDrawers.splice(i,0,new K.Drawer(cachedCanvas[i],`cache${i}`));
  
  updateLayerInternals();
  updateLayerUI();
}
function deleteLayer(i){
  layers.splice(i,1);
  layersHistory.splice(i,1);
  cache.splice(i,1);
  layersVisible.splice(i,1);
  cacheDrawers.splice(i,1);
  cachedCanvas.splice(i,1);
  
  const s=ui.find(layersUI[i])
  if(s!=undefined){
    const o=ui.find(s.overlayId);
    const b=ui.find(s.borderId);
    if(o!=undefined){
      ui.delete(o.id);
    }
    if(b!=undefined){
      ui.delete(b.id);
    }
    ui.delete(s.id);
    layersUI.splice(i,1);
  }
  if(drawing.currentLayer>=layers.length){
    drawing.currentLayer--;
  }
  updateLayerInternals();
  updateLayerUI();
}
function initPalette(){
  const size=sizes.bottomBar/2-sizes.paletteSliderHeight;
  const padding=dpr*2;
  const paddedSize=size-padding;
  const gap=Math.floor(((ui.w-sizes.bottomBar*0.5)-sizes.bottomBar*1.5)/size+1);
  for(let i=0;i<gap*2;i++){
    const p={
      id:undefined,
      colors:[]
    };
    const s=new BoxNode();
    s.childs=[];
    s.clickable=true;
    s.clickableZ=-1;
    s.i=i;
    s.onclicks={
      "start":(p,id)=>{
        if(buttonDisableTimer>0)return;
        if(s.rpos==undefined)return;
        const colors=[];
        if(s.colors!=undefined){
          for(let j=0;j<s.colors.length;j++){
            colors.push({
              fillColor:s.colors[j],
              func:()=>{
                const color=s.colors[j];
                const hsl=color.toHsl();
                colorPicker.h=hsl.h;
                colorPicker.s=hsl.s;
                colorPicker.l=hsl.l;
                colorPicker.palGroup=s.i;
                colorPicker.palSlot=j;
                
                updateColorPicker();
                updatePalette();
              }
            });
          }
        }
        if(colors.length>0){
          radialMenu(s.rpos,id,false,-Math.PI/2,
            ...colors
          );
        }
      },
      "startend":()=>{
        colorPicker.palGroup=s.i;
        colorPicker.palSlot=Mathk.clamp(colorPicker.palSlot,Math.max(0,palette[i].colors.length-1));
        updatePalette();
      }
    }
    
    p.id=ui.add(s);
    
    palette.push(p);
  }
  for(let i=0;i<20;i++){
    const p={
      id:undefined,
      colors:[]
    };
    
    p.id=palette[i%(gap*2)].id;
    palette.push(p);
  }
  const slider=new BoxNode();
  slider.clickable=true;
  slider.clickableZ=1;
  slider.onclicks={
    "start":(p,id)=>{
      paletteSliderTouch=id;
      paletteSliderTouchStart=p.x;
    }
  }
  paletteSlider=ui.add(slider);
  
  const bottomBar=ui.find(bottomBarId);
  if(bottomBar!=undefined){
    const blackRectLeft=Utils.clone(bottomBar);
    blackRectLeft.w=`${sizes.bottomBar*1.5}px`;
    blackRectLeft.z=-0.5;
    ui.add(blackRectLeft);
    
    const blackRectRight=Utils.clone(bottomBar);
    blackRectRight.w=`${sizes.bottomBar*0.5}px`;
    blackRectRight.align=1;
    blackRectRight.x=1;
    blackRectRight.z=-0.5;
    ui.add(blackRectRight);
  }
  
  if(paletteData!=undefined){
    for(let i=0;i<paletteData.length;i++){
      const pd=paletteData[i].map((c)=>{return Color.hex(c)});
      if(palette[i]!=undefined){
        palette[i].colors=pd;
      }
    }
  }
}
function deleteColorGroup(i){
  const p=palette[i];
  p.colors=[];
  const s=ui.find(p.id);
  if(s!=undefined){
    for(const cid of s.childs){
      ui.delete(cid);
    }
    s.childs=[];
  }
}
function initPaletteBlocker(){
  if(paletteBlocker)return;
  paletteBlocker=true;
  const bottomBar=ui.find(bottomBarId);
  if(bottomBar!=undefined){
    const blockerLeft=new ClickBlocker();
    blockerLeft.w=sizes.bottomBar*1.5/ui.w;
    blockerLeft.h=sizes.bottomBar/ui.h
    blockerLeft.align=-1;
    blockerLeft.baseline=1;
    blockerLeft.x=0;
    blockerLeft.y=1;
    blockerLeft.z=-0.5;
    ui.addClickBlocker(blockerLeft);
    
    const blockerRight=new ClickBlocker();
    blockerRight.w=sizes.bottomBar*0.5/ui.w;
    blockerRight.h=sizes.bottomBar/ui.h
    blockerRight.align=1;
    blockerRight.baseline=1;
    blockerRight.x=1;
    blockerRight.y=1;
    blockerRight.z=-0.5;
    ui.addClickBlocker(blockerRight);
  }
}
function updatePalette(){
  const size=sizes.bottomBar/2-sizes.paletteSliderHeight;
  const padding=dpr*2;
  const paddedSize=size-padding;
  const gap=Math.floor(((ui.w-sizes.bottomBar*0.5)-sizes.bottomBar*1.5)/size+1);
  for(let i=0;i<gap*2;i++){
    const pos=new Vec(
      Math.floor(i/2)*size+size/2+sizes.bottomBar*1.5+paletteSliderScroll,
      ui.h-(i%2===0?1.5:0.5)*size-sizes.paletteSliderHeight*2
    );
    const count=Math.floor(-(pos.x-sizes.bottomBar*1.5+size/2)/(gap*size))+1;
    if(pos.x<sizes.bottomBar*1.5-size/2){
      pos.x=pos.x+gap*size*count;
    }
    const ii=i+count*gap*2;
    let p=palette[ii];
    
    if(p==undefined){
      continue;
    }
    
    const s=ui.find(p.id);
    
    if(s!=undefined){
      s.colors=p.colors;
      s.w=`${paddedSize}px`;
      s.h=s.w;
      s.x=`${pos.x}px`;
      s.y=`${pos.y}px`;
      s.style=`rounded/radius:0.01,textColor:black`;
      s.z=-1;
      s.i=ii;
      const tas=ui.findTouchAreas(s.id);
      for(const ta of tas){
        ta.x=pos.x/ui.w;
        ta.y=pos.y/ui.h;
        ta.w=paddedSize/ui.w;
        ta.h=paddedSize/ui.h;
      }
      s.rpos=new Vec(pos.x,pos.y);
      const spos=s.getBox(ui);
      const size=pxlessVec(new Vec(s.w,s.h));
      let match=false;
      if(p.colors.length>0){
        match=s.childs.every((c,ii)=>{
          const cs=ui.find(c);
          if(cs!=undefined){
            const hex=cs.fillColor;
            return hex===p.colors[ii].toHex();
          }
          return false;
        });
      }
      
      if((!match)||(s.childs.length!==p.colors.length)){
        if(s.childs.length>0){
          for(const cid of s.childs){
            ui.delete(cid);
          }
        }
        s.childs=[];
        for(let i=0;i<p.colors.length;i++){
          const color=p.colors[i];
          const sc=new BoxNode();
          sc.w=`${size.x/p.colors.length+dpr/3}px`;
          sc.h=`${size.y}px`;
          sc.x=`${spos.x+i*size.x/p.colors.length}px`;
          sc.y=`${pos.y}px`;
          sc.fillColor=color.toHex();
          sc.align=-1;
          s.childs.push(ui.add(sc));
        }
      }
      if(p.colors.length>0&&ii!==colorPicker.palGroup){
        s.visible=false;
      }else{
        if(ii===colorPicker.palGroup){
          s.w=`${paddedSize+dpr*2}px`;
          s.h=s.w;
          s.text=undefined;
          s.fillColor=Color.white().toHex();
        }else{
          s.fillColor=Color.gray(0.2).toHex();
          s.text="+";
        }
        s.visible=true;
      }
      if(s.childs.length>0){
        for(let i=0;i<s.childs.length;i++){
          const cid=s.childs[i];
          const sc=ui.find(cid);
          if(sc!=undefined){
            sc.w=`${size.x/p.colors.length+dpr/3}px`;
            sc.h=`${size.y}px`;
            sc.x=`${spos.x+i*size.x/p.colors.length}px`;
            sc.y=`${pos.y}px`;
            sc.z=-1+0.1;
          }
        }
      }
    }
  }
  const slider=ui.find(paletteSlider);
  if(slider!=undefined){
    const pos=new Vec(
      sizes.bottomBar*1.5+paletteSliderScroll,
      ui.h-sizes.paletteSliderHeight
    );
    const sliderWidth=Math.ceil(palette.length/2)*size;
    const sliderHeight=sizes.paletteSliderHeight+padding;
    slider.w=`${sliderWidth}px`;
    slider.h=`${sliderHeight}px`;
    slider.x=`${pos.x}px`;
    slider.y=`${pos.y}px`;
    slider.align=-1;
    slider.text="";
    slider.z=-1;
    //mysterious magic number (5)
    for(let i=0;i<sliderWidth/5;i++){
      slider.text+="| ";
    }
    slider.style="normal/textColor:black";
    const rect=slider.getBox(ui);
    ui.findTouchAreas(paletteSlider).forEach(ta=>{
      ta.x=(rect.x+rect.w/2)/ui.w;
      ta.y=(rect.y+rect.h/2)/ui.h;
      ta.w=rect.w/ui.w;
      ta.h=rect.h/ui.h;
    });
  }
  const jsonPalette=[];
  for(let i=0;i<palette.length;i++){
    const p=palette[i];
    if(p!=undefined){
      const colors=p.colors.map((c)=>{
        return c.toHex();
      });
      jsonPalette[i]=colors;
    }
  }
  localStorage.setItem("palette",JSON.stringify(jsonPalette));
  ui.draw();
}

updatePalette();
function pxlessVec(vec){
  return new Vec(
    Number.isFinite(vec.x)?vec.x:Number(vec.x.slice(0,-2)),
    Number.isFinite(vec.y)?vec.y:Number(vec.y.slice(0,-2))
  );
}


function drawTile(pos){
  const drawpos=Vec.floor(cam.toScreen(pos));
  const drawsize=Vec.ceil(Vec.square(cam.zoom));
  Draw.fillStyle=(pos.x+pos.y)%2==0?Color.gray(0.65):Color.gray(0.8);
  Drawv.fillRect(drawpos,drawsize);
}
function getBackgroundColor(pos){
  return (pos.x+pos.y)%2==0?Color.gray(0.65):Color.gray(0.8);
}
function drawLayer(i){
  if(cache[i]==undefined)return;
  if(!layersVisible[i])return;
  const drawpos=Vec.floor(cam.toScreen(new Vec(0,0)));
  const drawsize=Vec.ceil(Vec.mul2(Vec.square(cam.zoom),drawing.size));
  Drawv.image(cache[i],drawpos,drawsize);
}
function getDisplayedPixel(pos,change=false,changeTo=undefined){
  if(!change){
    let i=layers.length-1;
    let color=undefined;
    while(i>=0){
      color=layers[i].get(pos.x,pos.y);
      if(color!=undefined){
        break;
      }
      i--;
    }
    if(color==undefined){
      color=getBackgroundColor(pos);
    }
    return color;
  }else{
    if(changeTo==undefined){
      let i=layers.length-1;
      let color=undefined;
      while(i>=0){
        if(i!==drawing.currentLayer){
          color=layers[i].get(pos.toString());
        }
        if(color!=undefined){
          break;
        }
        i--;
      }
      if(color==undefined){
        color=getBackgroundColor(pos);
      }
      
      return color;
    }else{
      let i=layers.length-1;
      let color=undefined;
      while(i>=0){
        color=layers[i].get(pos.x,pos.y);
        if(color!=undefined){
          break;
        }
        if(i===drawing.currentLayer){
          color=changeTo;
          break;
        }
        i--;
      }
      if(color==undefined){
        color=getBackgroundColor(pos);
      }
      return color;
    }
  }
}

function draw(dt){
  Draw.channel(1);
  
  Draw.clear();
  Draw.fillStyle=Color.gray(0.2).toHex();
  Drawv.fillRect(new Vec(0,0),new Vec(canv.width,canv.height));
  
  const drawpos=Vec.floor(cam.toScreen(new Vec(0,0)));
  const drawsize=Vec.ceil(Vec.mul2(Vec.square(cam.zoom),drawing.size));
  if(backgroundCache!=undefined){
    Drawv.image(backgroundCache,drawpos,drawsize);
  }
  
  for(let i=0;i<drawing.currentLayer;i++){
    drawLayer(i);
  }
  if(cached||brushDragging){
    drawLayer(drawing.currentLayer);
  }else{
    if(cache[drawing.currentLayer]){
      Drawv.image(cache[drawing.currentLayer],drawpos,drawsize);
    }
    
    const toChange=chunkify(changed);
    for(const stringPos in toChange){
      const value=toChange[stringPos];
      const color=value.color;
      const pos=Vec.fromString(stringPos);
      const drawpos=Vec.floor(cam.toScreen(pos));
      const drawsize=Vec.ceil(Vec.mul(Vec.square(cam.zoom),value.size));
      Draw.fillStyle=getDisplayedPixel(pos,true,color);
      Drawv.fillRect(drawpos,drawsize);
    }
  }
  for(let i=drawing.currentLayer+1;i<layers.length;i++){
    drawLayer(i);
  }
  
  //draw selection
  if(selectFrom!=undefined&&selectTo!=undefined){
    if(mode.main==="select"){
      const drawpos=Vec.floor(cam.toScreen(selectFrom));
      const drawsize=Vec.ceil(Vec.mul(Vec.sub(selectTo,selectFrom),cam.zoom));
      Draw.strokeStyle="black";
      Draw.lineWidth=dpr;
      Drawv.strokeRect(drawpos,drawsize);
      if(selectPasting){
        const toPaste=getToPaste();
        const toPasteMap=new Map(Object.entries(toPaste));
        const toPasteChunkified=chunkify(toPasteMap);
        for(const stringPos in toPasteChunkified){
          const pos=Vec.fromString(stringPos);
          const value=toPasteChunkified[stringPos];
          const color=value.color;
          const drawpos=Vec.floor(cam.toScreen(pos));
          const drawsize=Vec.ceil(Vec.mul(Vec.square(cam.zoom),value.size));
          
          Draw.fillStyle=getDisplayedPixel(pos,true,color);
          Drawv.fillRect(drawpos,drawsize);
        }
      }
    }else{
      [selectFrom,selectTo]=[undefined,undefined];
    }
  }
  
  lastFps=lastFps+((1000/dt)-lastFps)*0.1;
  Draw.fillStyle="white";
  Draw.font=`${dpr*5}px Arial`;
  Draw.textAlign="left";
  Draw.textBaseline="top";
  Draw.strokeStyle="black";
  Draw.lineWidth=dpr;
  Draw.strokeText(`${Math.round(lastFps)} fps`,0,dpr);
  Draw.fillText(`${Math.round(lastFps)} fps`,0,dpr);
  
  Draw.textAlign="right";
  Draw.fillStyle=Color.rgba(1,1,1,0.5).toHex();
  Draw.font=`${dpr*3}px Arial`;
  Draw.fillText(ver,ui.w,dpr);
  if(printedTextTimer>0||printedTextPriority!=undefined){
    Draw.textAlign="left";
    Draw.textBaseline="bottom";
    const a=Mathk.clamp(printedTextTimer/500,0,1);
    const sa=Mathk.clamp(printedTextTimer/100,0,1);
    Draw.fillStyle=Color.rgba(1,1,0,a).toHex();
    Draw.strokeStyle=Color.rgba(0,0,0,sa).toHex();
    Draw.font=`${dpr*4}px Arial`;
    const pos=new Vec(dpr,ui.h-sizes.bottomBar-sizes.layerBar-dpr);
    const txt=printedTextPriority??printedText;
    Drawv.strokeText(txt,pos);
    Drawv.fillText(txt,pos);
  }
}

function print(text){
  printedText=text;
  printedTextTimer=2000;
}
function printPriority(text){
  printedTextPriority=text;
}
function printPriorityReset(){
  printedTextPriority=undefined;
}

async function createBitmap(source,useId=true){
  const id=++cachingId;
  const bitmap=await createImageBitmap(source);
  
  if(useId&&(id!==cachingId)){
    bitmap.close();
    return null;
  }
  
  return bitmap;
}

function chunkify(pixels){
  let chunkSize=2;
  let chunked={};
  const s=[
    new Vec(0,0),
    new Vec(1,0),
    new Vec(0,1),
    new Vec(1,1)
  ]
  pixels.forEach((value,stringPos)=>{
    chunked[stringPos]={};
    chunked[stringPos].color=value;
    chunked[stringPos].size=1;
  });
  
  while(chunkSize<=Math.max(drawing.size.x,drawing.size.y)){
    for(let x=0;x<drawing.size.x;x+=chunkSize){
      for(let y=0;y<drawing.size.y;y+=chunkSize){
        const pos=new Vec(x,y);
        if(chunked[pos.toString()]==undefined)continue;
        let col=chunked[pos.toString()].color;
        if(col==undefined)continue;
        if(chunked[pos.toString()].size!==chunkSize/2)continue;
        
        let chunkable=true;
        for(const d of s){
          const other=chunked[Vec.add(pos,Vec.mul(d,chunkSize/2)).toString()];
          let otherColor;
          let otherSize=1;
          if(other==undefined){
            otherColor=undefined;
          }else{
            otherColor=other.color;
            otherSize=other.size;
          }
          chunkable=chunkable&&sameColor(col,otherColor)&&other.size===chunkSize/2;
        }
        
        if(chunkable){
          chunked[pos.toString()]={};
          chunked[pos.toString()].size=chunkSize;
          chunked[pos.toString()].color=col;
          for(let i=1;i<4;i++){
            const d=s[i];
            const otherPos=Vec.add(pos,Vec.mul(d,chunkSize/2)).toString();
            delete chunked[otherPos];
          }
        }
      }
    }
    chunkSize*=2;
  }
  return chunked;
}
async function cacheCanvas(){
  const toChange=chunkify(cacheChanged);
  //console.log(`${cacheChanged.size} => ${Object.keys(toChange).length}`);
  cacheChanged.clear();
  
  Draw.channel("cache"+drawing.currentLayer);
  
  for(const stringPos in toChange){
    const value=toChange[stringPos];
    const color=value.color;
    const pos=Vec.fromString(stringPos);
    if(color==undefined){
      Drawv.clearRect(pos,Vec.square(value.size));
    }else{
      Draw.fillStyle=color;
      Drawv.fillRect(pos,Vec.square(value.size));
    }
  }
  
  cache[drawing.currentLayer]=await createBitmap(cachedCanvas[drawing.currentLayer]);
  
  if(cache[drawing.currentLayer]!=null){
    updateLayerUI();
    cached=true;
    caching=false;
  }
}
function tryCache(){
  cacheTimer=1;
  caching=false;
  cached=false;
}

ui.debugPointer=true;
const raf=new K.Raf((dt,t)=>{
  
  if(!backgroundCache&&!cachingBackground){
    cachingBackground=true;
    const backgroundCacheCanvas=document.createElement("canvas");
    backgroundCacheCanvas.width=drawing.size.x;
    backgroundCacheCanvas.height=drawing.size.y;
    const bctx=backgroundCacheCanvas.getContext("2d");
    for(let x=0;x<drawing.size.x;x++){
      for(let y=0;y<drawing.size.y;y++){
        const v=new Vec(x,y);
        bctx.fillStyle=getBackgroundColor(v).toHex();
        bctx.fillRect(x,y,1,1);
      }
    }
    
    createBitmap(backgroundCacheCanvas,false).then(bc=>{
      backgroundCache=bc;
      updateLayerUI();
    });
  }
  
  tapTimer-=dt;
  cacheTimer-=dt;
  buttonDisableTimer-=dt;
  popupButtonDisableTimer-=dt;
  disablePixelChangeTimer-=dt;
  selectUndraggableDelay-=dt;
  printedTextTimer-=dt;
  resizeScreenTimer-=dt;
  for(const key in doubleClickTimer){
    doubleClickTimer[key]-=dt;
  }
  if(isDrawing){
    tryCache();
  }
  if(!caching&&!cached&&cacheTimer<=0){
    caching=true;
    cachingId++;
    cacheCanvas();
  }
  draw(dt);
  if(mode.popup==="color"){
    
    function changeColor(p){
      const colorSquare=ui.find(colorPicker.id);
      if(colorSquare==undefined)return;
      const rect=colorSquare.getBox(ui);
      const pos=Vec.div2(Vec.sub(p,new Vec(rect.x,rect.y)),new Vec(rect.w,rect.h));
      const s=Mathk.clamp(pos.x,0,1);
      const v=Mathk.clamp((1-pos.y),0,1)
      const hsl=Color.hsvToHsl(colorSquare.h,s,v);
      
      colorPicker.s=hsl.s;
      colorPicker.l=hsl.l;
      
      updateColorPicker();
      updateColorPickerUI();
    }
    function changeColorHue(p){
      const colorSlider=ui.find(colorPicker.hid);
      if(colorSlider==undefined)return;
      const rect=colorSlider.getBox(ui);
      const pos=Vec.div2(Vec.sub(p,new Vec(rect.x,rect.y)),new Vec(rect.w,rect.h));
      colorPicker.h=Mathk.clamp(pos.y,0,1);
      updateColorPicker();
      updateColorPickerUIHue();
      updateColorPickerUI();
    }
    
    if(colorPicker.tid!=undefined&&pointer.touches.has(colorPicker.tid)){
      const p=pointer.touches.get(colorPicker.tid);
      changeColor(p);
    }
    if(colorPicker.thid!=undefined&&pointer.touches.has(colorPicker.thid)){
      const p=pointer.touches.get(colorPicker.thid);
      changeColorHue(p);
    }
  }
  
  if(window.innerWidth!==canv.width||window.innerHeight!==canv.height){
    const to=new Vec(window.innerWidth,window.innerWidth/screenRatio);
    
  }
});
raf.run()