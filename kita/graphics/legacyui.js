import {Draw,Drawv} from "../graphics/drawer.js";
import {QJSON} from "../utils/qjson.js";
import {Utils} from "../utils/utils.js";
import {Vec} from "../math/geom.js";
import {Pointer} from "../utils/pointer.js";
import {Color} from "../graphics/color.js";

//LegacyUI class for HTML canvas based UI

//Old, badly coded UI
//Kept for this project

//Please always use px positioning for node and 0-1 positioning
//for touch area or click blocker if possible
//There may be bugs if you dont

//Position is in range of 0 to 1 (left-right/top-bottom)
//"raw" methods means it returns and uses the 0 to 1 coordinate. The regular one returns in px
export class LegacyUI{
  #lastId=0;
  constructor(drawer,pointer){
    this.debugPointer=false;
    
    this.drawer=drawer;
    this.nodes=[];
    this.touchAreas=[];
    this.touchBlockers=[];
    this.textInputs={};
    this.#lastId=0;
    if(pointer==undefined){
      this.pointer=new Pointer(drawer.canv,true);
    }else{
      this.pointer=pointer;
      this.pointer.useVec=true;
    }
    this.pointer.start=((pos,id)=>{
      this.updateTouches("start",pos,id);
    });
    this.pointer.move=((pos,id,d)=>{
      this.updateTouches("move",pos,id,d);
    });
    this.pointer.end=((pos,id)=>{
      this.updateTouches("end",pos,id);
    });
  }
  clearTouches(){
    this.pointer.touches.clear();
  }
  updateTouches(state,pos,id,d){
    function validTouch(pos,touchArea,ui,ignoreBlockers=false,outside=false){
      if(pos==undefined)return false;
      if(!ignoreBlockers){
        for(const cb of ui.touchBlockers){
          if(touchArea.z>cb.z)continue;
          const blocked=UIUtils.inside(UIUtils.toWorld(pos,ui),cb);
          if(blocked){
            return false;
          }
        }
      }
      const inside=UIUtils.inside(UIUtils.toWorld(pos,ui),touchArea);
      return outside?!inside:inside;
    }
    for(const a of this.touchAreas){
      a.node.hovered=false;
    }
    for(const [i,t] of this.pointer.touches){
      for(const a of this.touchAreas){
        if(validTouch(pos,a,this)){
          a.node.hovered=true;
          a.node.hoveredc&&=true;
        }
      }
    }
    if(state==="start"){
      for(const a of this.touchAreas){
        if(validTouch(pos,a,this)){
          if(a.state==="start"){
            a.onclick(pos,id,new Vec(0,0),a);
          }
          a.node.hoveredc=true;
        }
        if(validTouch(pos,a,this,false,true)){
          if(a.state==="outside"){
            a.onclick(pos,id,new Vec(0,0),a);
          }
        }
      }
    }
    
    if(state==="move"){
      for(const a of this.touchAreas){
        const left=validTouch(Vec.sub(pos,d),a,this)&&!validTouch(pos,a,this);
        if(validTouch(pos,a,this)){
          if(a.state==="move"){
            a.onclick(pos,id,d,a);
          }
          if(validTouch(this.pointer.touchesOrigin.get(id),a,this)){
            a.node.hoveredc=true;
          }
        }
        if(a.state==="left"&&left){
          a.onclick(pos,id,d,a);
        }
        if(left){
          a.node.hoveredc=false;
        }
      }
    }
    if(state==="end"){
      for(const a of this.touchAreas){
        if(validTouch(pos,a,this,true)){
          if(a.state==="end"){
            a.onclick(pos,id,new Vec(0,0),a);
          }
          if(a.state==="startend"&&validTouch(pos,a,this)&&validTouch(this.pointer.touchesOrigin.get(id),a,this)){
            a.onclick(pos,id,new Vec(0,0),a);
          }
          a.node.hovered=false;
        }
        if(validTouch(this.pointer.touchesOrigin.get(id),a,this,true)){
          a.node.hoveredc=false;
        }
      }
    }
  }
  clear(){
    this.nodes=[];
    this.clickAreas=[];
  }
  add(node){
    node.id=this.#lastId++;
    this.nodes.push(node);
    if(node.clickable){
      this.addClickRect(node);
    }
    if(node.textInput){
      const inp=document.createElement("input");
      
      inp.style.position="absolute";
      const rect=node.getBox(this);
      inp.style.left=`${rect.x}px`;
      inp.style.top=`${rect.y}px`;
      inp.style.width=`${rect.w}px`;
      inp.style.height=`${rect.h}px`;
      inp.style.border=0;
      inp.style.padding=0;
      inp.style.zIndex=10000
      inp.style.opacity=0;
      inp.tabIndex=-1;
      inp.style.pointerEvents="none";
      inp.autocapitalize=node.textInputAutocapitalize?"sentences":"none";
      document.body.appendChild(inp);
      
      this.textInputs[node.id]=inp;
      
      function updateText(){
        const textSelectionStart=node.textSelectionStart;
        
        if(node.focus&&textSelectionStart!=undefined){
          node.text=inp.value.slice(0,textSelectionStart)+"|"+inp.value.slice(textSelectionStart);
        }else{
          node.text=inp.value;
        }
      }
      inp.addEventListener("input",()=>{
        updateText();
        if(node.onInput){
          node.onInput(inp.value);
        }
        node.lastTextInput=inp.value;
        this.draw();
      });
      document.addEventListener("selectionchange",()=>{
        if(inp.value.length>0){
          node.textSelectionStart=inp.selectionStart;
          updateText();
          this.draw();
        }
      });
      
      const copy=Utils.clone(node);
      copy.clickable=true;
      copy.onclicks={
        start:()=>{
          if(node.focus)return;
          inp.focus();
          inp.value=node.text;
          node.focus=true;
          updateText();
          this.draw();
        },
        outside:()=>{
          if(!node.focus)return;
          inp.blur();
          node.focus=false;
          updateText();
          this.draw();
        }
      };
      copy.onclick=undefined;
      
      this.addClickRect(copy);
    }
    return node.id;
  }
  delete(id){
    const deleteIndex=this.nodes.findIndex(n=>{return n.id===id;});
    if(deleteIndex>0){
      this.nodes.splice(deleteIndex,1);
    }
    //also delete its clickRect if its clickable
    while(true){
      const clickRectDeleteIndex=this.touchAreas.findIndex(n=>{return n.id===id;});
      if(clickRectDeleteIndex>0){
        this.touchAreas.splice(clickRectDeleteIndex,1);
      }else{
        break;
      }
    }
    //also delete its textInput
    if(Object.hasOwn(this.textInputs,id)){
      this.textInputs[id].remove();
    }
  }
  find(id){
    const index=this.nodes.findIndex(n=>{return n.id===id;});
    if(index==-1)return null;
    return this.nodes[index];
  }
  findTouchAreas(id){
    return this.touchAreas.filter(n=>{return n.id===id;});
  }
  addClickBlocker(cb){
    this.touchBlockers.push(cb);
  }
  clearClickBlocker(){
    this.touchBlockers=[];
  }
  getById(id){
    return this.nodes[this.nodes.findIndex(n=>{return n.id===id;})];
  }
  addAll(...nodes){
    for(let i=0;i<nodes.length;i++){
      const n=nodes[i];
      this.add(n);
    }
  }
  addClickRect(node){
    if(node instanceof BoxNode){
      if(node.onclicks===undefined){
        node.onclicks={"start":node.onclick};
      }
      const parsed=UIUtils.parseNode(node,this);
      const z=node.clickableZ==undefined?node.z:node.clickableZ;
      if("start" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"start",id:node.id,z:z,node:node,onclick:node.onclicks.start,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
      if("move" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"move",id:node.id,z:z,node:node,onclick:node.onclicks.move,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
      if("end" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"end",id:node.id,z:z,node:node,onclick:node.onclicks.end,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
      if("startend" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"startend",id:node.id,z:z,node:node,onclick:node.onclicks.startend,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
      if("left" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"left",id:node.id,z:z,node:node,onclick:node.onclicks.left,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
      if("outside" in node.onclicks){
        this.touchAreas.push(Utils.newWith(ClickRect,{state:"outside",id:node.id,z:z,node:node,onclick:node.onclicks.outside,x:parsed.x,y:parsed.y,w:parsed.w,h:parsed.h,align:node.align,baseline:node.baseline}));
      }
    }
  }
  draw(){
    Draw.channel(this.drawer.channel);
    Draw.clear();
    const ordered=this.nodes;
    ordered.sort((a,b)=>a.z-b.z);
    for(const c of ordered){
      c.draw(this);
    }
  }
  get w(){
    return this.drawer.w;
  }
  get h(){
    return this.drawer.h;
  }
  get s(){
    return Math.min(this.w,this.h);
  }
}

export class UIUtils{
  constructor(){}
  static chamferBoxRaw(boxnode,amount){
    const bn=boxnode.getBoxRaw();
    return [
      new Vec(bn.x+bn.w,bn.y+bn.h-amount),
      new Vec(bn.x+bn.w,bn.y+amount),
      new Vec(bn.x+bn.w-amount,bn.y),
      new Vec(bn.x+amount,bn.y),
      new Vec(bn.x,bn.y+amount),
      new Vec(bn.x,bn.y+bn.h-amount),
      new Vec(bn.x+amount,bn.y+bn.h),
      new Vec(bn.x+bn.w-amount,bn.y+bn.h)
    ];
  }
  //why does this exist?
  static chamferBoxRawUI(boxnode,amount,ui){
    return this.chamferBoxRaw(boxnode,amount).map((v)=>{return new Vec(v.x=v.x*ui.w,v.y=v.y*ui.h);});
  }
  static chamferBox(boxnode,amount,ui){
    const bn=boxnode.getBox(ui);
    return [
      new Vec(bn.x+bn.w,bn.y+bn.h-amount),
      new Vec(bn.x+bn.w,bn.y+amount),
      new Vec(bn.x+bn.w-amount,bn.y),
      new Vec(bn.x+amount,bn.y),
      new Vec(bn.x,bn.y+amount),
      new Vec(bn.x,bn.y+bn.h-amount),
      new Vec(bn.x+amount,bn.y+bn.h),
      new Vec(bn.x+bn.w-amount,bn.y+bn.h)
    ];
  }
  static roundedBox(boxnode,amount,ui){
    const bn=boxnode.getBox(ui);
    return [
      new Vec(bn.x+bn.w,bn.y+amount),
      {arc:true,x:bn.x+bn.w-amount,y:bn.y+amount,radius:amount,from:0,to:-Math.PI/2,clockwise:true},
      new Vec(bn.x+amount,bn.y),
      {arc:true,x:bn.x+amount,y:bn.y+amount,radius:amount,from:-Math.PI/2,to:Math.PI,clockwise:true},
      new Vec(bn.x,bn.y+bn.h-amount),
      {arc:true,x:bn.x+amount,y:bn.y+bn.h-amount,radius:amount,from:Math.PI,to:Math.PI/2,clockwise:true},
      new Vec(bn.x+amount,bn.y+bn.h),
      {arc:true,x:bn.x+bn.w-amount,y:bn.y+bn.h-amount,radius:amount,from:Math.PI/2,to:0,clockwise:true}  
    ];
  }
  static getOffset(node){
    return {x:(node.align==0?-0.5:(node.align==1?-1:0)),y:(node.baseline==0?-0.5:(node.baseline==1?-1:0))};
  }
  static inside(vec,boxnode){
    const bn=boxnode.getBoxRaw();
    return vec.x>bn.x&&vec.x<bn.x+bn.w
    &&vec.y>bn.y&&vec.y<bn.y+bn.h;
  }
  static toWorld(vec,ui){
    return new Vec(vec.x/ui.w,vec.y/ui.h);
  }
  static parseNode(bn,ui){
    const converted=Utils.clone(bn);
    //positioning x y w h
    function parse(value,dimension){
      if(typeof value==="string"){
        if(value.slice(-2)==="px"){
          value=value.slice(0,-2);
          let inversed=false;
          if(value.slice(0,1)==="_"){
            value=value.slice(1);
            inversed=true;
          }
          return inversed?(1-(parseInt(value)/dimension)):parseInt(value)/dimension;
        }
      }
      return value;
    }
    converted.x=parse(bn.x,ui.w);
    converted.y=parse(bn.y,ui.h);
    converted.w=parse(bn.w,ui.w);
    converted.h=parse(bn.h,ui.h);
    return converted;
  }
}

export class Arranger{
  constructor(ui,boxnode,type="grid"){
    this.box=boxnode;
    this.type=type;
    this.ui=ui;
  }
  arrange(...nodes){
    if(this.type=="grid"){
      if(this.columns==undefined){
        this.columns=1;
      }
      if(this.rows==undefined){
        this.rows=Math.ceil(nodes.length/this.columns);
      }
      const box=this.box.getBox(this.ui);
      for(let i=0;i<nodes.length;i++){
        const n=nodes[i];
        const r=(Math.floor(i/this.columns)+1)/(this.rows+1);
        const c=(i%this.columns+1)/(this.columns+1);
        const draw={x:c*box.w+box.x,y:r*box.h+box.y};
        n.x=draw.x/this.ui.w;
        n.y=draw.y/this.ui.h;
      }
    }
  }
}

export class ClickRect{
  constructor(node,onclick,x=0.5,y=0.5){
    this.x=x;
    this.y=y;
    this.align=0;
    this.baseline=0;
    this.z=0;
    this.w=0.1;
    this.h=0.1;
    this.node=node;
    this.onclick=onclick;
    this.state="start";
  }
  getBox(ui){
    const tmp=Utils.newWith(BoxNode,{x:this.x,y:this.y,w:this.w,h:this.h,align:this.align,baseline:this.baseline});
    return tmp.getBox(ui);
  }
  getBoxRaw(){
    const tmp=Utils.newWith(BoxNode,{x:this.x,y:this.y,w:this.w,h:this.h,align:this.align,baseline:this.baseline});
    return tmp.getBoxRaw();
  }
}
//  Disables all ClickRect inside ClickBlocker's rect
//  except if the ClickRect has z value higher than
//  the ClickBlocker.

//  Note: if a half of a ClickRect is outside of ClickBlocker,
//  that half still works and onclick functions
//  adapts accordingly.
export class ClickBlocker{
  constructor(node,onclick,x=0.5,y=0.5){
    this.x=x;
    this.y=y;
    this.align=0;
    this.baseline=0;
    this.z=0;
    this.w=0.1;
    this.h=0.1;
    this.node=node;
    this.onclick=onclick;
    this.state="start";
  }
  getBox(ui){
    const tmp=Utils.newWith(BoxNode,{x:this.x,y:this.y,w:this.w,h:this.h,align:this.align,baseline:this.baseline});
    return tmp.getBox(ui);
  }
  getBoxRaw(){
    const tmp=Utils.newWith(BoxNode,{x:this.x,y:this.y,w:this.w,h:this.h,align:this.align,baseline:this.baseline});
    return tmp.getBoxRaw();
  }
}



export class Node{
  constructor(x=0.5,y=0.5){
    this.x=x;
    this.y=y;
    this.align=0;
    this.baseline=0;
    this.z=0;
    this.clickable=false;
    this.clickableZ=undefined; //uses node's z if undefined

    /*
    Will always use onclicks if onclicks !== undefined, else onclick will be used
    Example:
    
    this.onclicks={
      "start":new Function(...),
      "move":new Function(...),
      "end":new Function(...)
    }
    
    onclick=x is the same as this.onclicks={"start":x}
    
    "start" is executed if a pointer starts inside this node
    "move" is executed if a pointer moves inside this node
    "end" is executed if a pointer ends inside this node
    "startend" is executed if a pointer that started inside this node ends inside this node
    "left" is executed if a pointer that started inside this node, left the node (by moving)
    "outside" is same as start but if a pointer starts outside this node
    
    You can not modify onclick or onclicks once this node is added to an LegacyUI
    */
    this.onclick=new Function();
    this.onclicks=undefined;
    this.visible=true;
  }
}
export class BoxNode extends Node{
  constructor(x=0.5,y=0.5){
    super(x,y);
    this.w=0.1;
    this.h=0.1;
    this.style="normal";
    this.hoverStyle=undefined;
    this.hovercStyle=undefined;
    this.activeStyle=undefined;
    this.borderColor="white";
    this.fillColor="white";
    
    this.hovered=false;
    this.hoveredc=false;
    this.active=false;
    this.textSize=10;
    
    this.focus=false
    this.focusStyle=undefined;
    this.textInput=false;
  }
  draw(ui){
    if(!this.visible)return;
    const parsed=UIUtils.parseNode(this,ui);
    const draw=parsed.getBox(ui);
    Draw.lineWidth=ui.s/200;
    function getStyle(node){
      if(node.hoveredc&&node.hovercStyle!=undefined){
        return node.hovercStyle;
      }else if(node.focus&&node.focusStyle!=undefined){
        return node.focusStyle;
      }else if(node.hovered&&node.hoverStyle!=undefined){
        return node.hoverStyle;
      }else if(node.active&&node.activeStyle!=undefined){
        return node.activeStyle;
      }else{
        return node.style;
      }
    }
    const styles=getStyle(this).split("/");
      
    const style=styles[0];
    let stylemod=Utils.isValidQJSON(styles[1])?QJSON.parse(styles[1]):{};
    
    Draw.strokeStyle=stylemod.borderColor??this.borderColor;
    Draw.fillStyle=stylemod.fillColor??this.fillColor;
    stylemod.radius??=0.05;
    stylemod.border??=false;
    stylemod.textColor??="white";
    stylemod.borderType??="all";
    
    if(style=="chamfered"){
      const lines=UIUtils.chamferBox(parsed,stylemod.radius*ui.s,ui);
      for(let i=0;i<lines.length;i++){
        const l=lines[i];
        if(i==0){
          Draw.moveTo(l.x,l.y);
        }else{
          Draw.lineTo(l.x,l.y);
        }
      }
      Draw.closePath();
    }else if(style=="rounded"){
      const lines=UIUtils.roundedBox(parsed,stylemod.radius*ui.s,ui);
      for(let i=0;i<lines.length;i++){
        const l=lines[i];
        if(l.arc){
          Draw.arc(l.x,l.y,l.radius,l.from,l.to,l.clockwise);
        }else{
          if(i==0){
            Draw.moveTo(l.x,l.y);
          }else{
            Draw.lineTo(l.x,l.y);
          }
        }
      }
      Draw.closePath();
    }else if(style=="circle"){
      Draw.beginPath();
      const r=draw.w>draw.h?draw.h/2:draw.w/2;
      const from=stylemod.from??0;
      const to=stylemod.to??Math.PI*2;
      const clockwise=stylemod.clockwise??true;
      Draw.arc(draw.xc,draw.yc,r,from,to,clockwise);
      if(stylemod.inside??false){
        Draw.lineTo(draw.xc,draw.yc);
      }
    }else if(style=="normal"){
      Draw.rect(draw.x,draw.y,draw.w,draw.h);
    }
    if(style!="none"){Draw.fill();}
    if(this.text!=undefined){
      Draw.font="bold "+this.textSize+"px Arial";
      Draw.textAlign=stylemod.textAlign??"center";
      Draw.textBaseline=stylemod.textBaseline??"middle";
      Draw.fillStyle=stylemod.textColor;;
      Draw.fillText(this.text,draw.x+draw.w/2+(stylemod.textOffsetX??0),draw.y+draw.h/2+(stylemod.textOffsetY??0));
    }
    if(style!="none"&&stylemod.border){
      Draw.lineWidth=stylemod.borderWidth??1;
      
      if(stylemod.borderType==="all"){
        Draw.stroke();
      }else if(stylemod.borderType==="bottom"){
        const rect=this.getBox(ui);
        Draw.moveTo(rect.x,rect.y+rect.h);
        Draw.lineTo(rect.x+rect.w,rect.y+rect.h);
        Draw.stroke();
      }
    }
    if(this.image!=undefined){
      const rect=this.getBox(this);
      Draw.image(this.image,rect.x,rect.y,rect.w,rect.h);
    }
    if(this.imageOverlay!=undefined){
      const rect=this.getBox(this);
      Draw.image(this.imageOverlay,rect.x,rect.y,rect.w,rect.h);
    }
  }
  parseSize(ui=undefined){
    const size={};
    if(typeof this.w === "string"){
      const str=this.w;
      if(str.slice(0,1)==="h"){
        size.w=eval(this.h*(ui?ui.h:1));
      }else{
        if(str.slice(-2)==="px"){
          size.w=parseInt(str.slice(0,-2));
        }else{
          console.error("Invalid width parameter")
        }
      }
    }else{
      size.w=this.w*(ui?ui.w:1);
    }
    if(typeof this.h === "string"){
      const str=this.h;
      if(str.slice(0,1)==="w"){
        size.h=eval(this.w*(ui?ui.w:1));
      }else{
        if(str.slice(-2)==="px"){
          size.h=parseInt(str.slice(0,-2));
        }else{
          console.error("Invalid height parameter")
        }
      }
    }else{
      size.h=this.h*(ui?ui.h:1);
    }
    return size;
  }
  getBox(ui){
    const offset=UIUtils.getOffset(this);
    const size=this.parseSize(ui);
    let x=this.x*ui.w;
    let y=this.y*ui.h;
    if(typeof this.x==="string"){
      if(this.x.slice(-2)==="px"){
        x=parseInt(this.x.slice(0,-2));
      }
    }
    if(typeof this.y==="string"){
      if(this.y.slice(-2)==="px"){
        y=parseInt(this.y.slice(0,-2));
      }
    }
    
    const draw={x:x+offset.x*size.w,y:y+offset.y*size.h,w:size.w,h:size.h,xc:x,yc:y};
    return draw;
  }
  getBoxRaw(){
    const offset=UIUtils.getOffset(this);
    const copy=Utils.clone(this);
    const size=copy.parseSize();
    const draw={x:this.x+offset.x*size.w,y:this.y+offset.y*size.h,w:size.w,h:size.h,xc:this.x,yc:this.y};
    return draw;
  }
}
export class ButtonNode extends BoxNode{
  constructor(x=0.5,y=0.5){
    super(x,y);
  }
}