import {Mathk} from "../math/mathk.js";
import {Color} from "../graphics/color.js";

//Class that handles actual drawing through Drawv
//Construct only once on a canvas element!
export class Drawer{
  constructor(canv,channel=0){
    this.canv=canv;
    this.channel=channel;
    this.currentChannel=0;
    this.ctx=canv.getContext("2d");
    this.ctx.imageSmoothingEnabled=false;
    document.addEventListener("drawchannel",(e)=>{
      this.currentChannel=e.detail.channel;
    });
    document.addEventListener("draw",(e)=>{
      if(this.channel!==this.currentChannel){
        return;
      }
      const ctx=this.ctx;
      const d=e.detail;
      const type=d.type;
      if(type==="clear"){
        ctx.clearRect(0,0,canv.width,canv.height);
      }else if(type==="rect"){
        ctx.beginPath();
        ctx.rect(d.x,d.y,d.w,d.h);
      }else if(type==="fillrect"){
        ctx.fillRect(d.x,d.y,d.w,d.h);
      }else if(type==="strokerect"){
        ctx.strokeRect(d.x,d.y,d.w,d.h);
      }else if(type==="clearrect"){
        ctx.clearRect(d.x,d.y,d.w,d.h);
      }else if(type==="arc"){
        ctx.arc(d.x,d.y,d.radius,d.from,d.to,d.clockwise);
      }else if(type==="line"){
        if(d.begin){
          ctx.beginPath();
          ctx.moveTo(d.x,d.y);
        }else{
          ctx.lineTo(d.x,d.y);
        }
      }else if(type==="draw"){
        if(d.draw==="stroke"){
          ctx.stroke();
        }else if(d.draw==="fill"){
          ctx.fill();
        }
      }else if(type==="text"){
        if(d.draw==="stroke"){
          ctx.strokeText(d.text,d.x,d.y);
        }else if(d.draw==="fill"){
          ctx.fillText(d.text,d.x,d.y);
        }
      }else if(type==="image"){
        if(d.draw==="normal"){
          ctx.drawImage(d.img,d.x,d.y,d.w,d.h);
        }else if(d.draw==="crop"){
          ctx.drawImage(d.img,d.sx,d.sy,d.sw,d.sh,d.dx,d.dy,d.dw,d.dh);
        }
      }else if(d.type==="set"){
        if(d.to instanceof Color){
          d.to=d.to.toHex();
        }
        ctx[d.prop]=d.to;
      }else if(d.type==="beginpath"){
        ctx.beginPath();
      }else if(d.type==="closepath"){
        ctx.closePath();
      }else if(d.type==="translate"){
        ctx.translate(d.x,d.y);
      }else if(d.type==="scale"){
        ctx.scale(d.x,d.y);
      }else if(d.type==="save"){
        ctx.save();
      }else if(d.type==="restore"){
        ctx.restore();
      }
    });
  }
  resizeCanvas(){
    this.canv.width=window.innerWidth;
    this.canv.height=window.innerWidth;
  }
  get w(){
    return this.canv.width;
  }
  get h(){
    return this.canv.height;
  }
  set w(to){
    this.canv.width=to;
    return this;
  }
  set h(to){
    this.canv.height=to;
    return this;
  }
}
//Class for drawing without needing ctx reference
export class Draw{
  constructor(){}
  static event(detail){
    document.dispatchEvent(new CustomEvent("draw",{
      detail:detail
    }));
  }
  static clear(){
    this.event({type:"clear"});
  }
  static circle(x,y,radius){
    this.event({type:"arc",x:x,y:y,radius:radius,from:0,to:Mathk.TAU,clockwise:true});
  }
  static arc(x,y,radius,from,to,clockwise=true){
    this.event({type:"arc",x:x,y:y,radius:radius,from:from,to:to,clockwise:clockwise});
  }
  static beginPath(){
    this.event({type:"beginpath"});
  }
  static closePath(){
    this.event({type:"closepath"});
  }
  static lineTo(x,y){
    this.event({type:"line",x:x,y:y,begin:false});
  }
  static moveTo(x,y){
    this.event({type:"line",x:x,y:y,begin:true});
  }
  static fillRect(x,y,w,h){
    this.event({type:"fillrect",x:x,y:y,w:w,h:h});
  }
  static clearRect(x,y,w,h){
    this.event({type:"clearrect",x:x,y:y,w:w,h:h});
  }
  static strokeRect(x,y,w,h){
    this.event({type:"strokerect",x:x,y:y,w:w,h:h});
  }
  static rect(x,y,w,h){
    this.event({type:"rect",x:x,y:y,w:w,h:h});
  }
  static stroke(){
    this.event({type:"draw",draw:"stroke"});
  }
  static fill(){
    this.event({type:"draw",draw:"fill"});
  }
  static strokeText(text,x,y){
    this.event({type:"text",draw:"stroke",text:text,x:x,y:y});
  }
  static fillText(text,x,y){
    this.event({type:"text",draw:"fill",text:text,x:x,y:y});
  }
  static image(img,x=0,y=0,w,h,dx,dy,dw,dh){
    w??=img.width;
    h??=img.height;
    if(arguments.length==5||arguments.length==3||arguments.length==1){
      w=w??img.width;
      h=h??img.height;
      this.event({type:"image",draw:"normal",img:img,x:x,y:y,w:w,h:h});
    }else if(arguments.length==9){
      this.event({type:"image",draw:"crop",img:img,sx:x,sy:y,sw:w,sh:h,dx:dx,dy:dy,dw:dw,dh:dh});
    }
  }
  static set(prop,value){
    this.event({type:"set",prop:prop,to:value});
  }
  static channel(cha){
    document.dispatchEvent(new CustomEvent("drawchannel", {
      detail:{
        channel:cha
      }
    }));
  }
  static set fillStyle(value){this.event({type:"set",prop:"fillStyle",to:value});}
  static set strokeStyle(value){this.event({type:"set",prop:"strokeStyle",to:value});}
  static set textAlign(value){this.event({type:"set",prop:"textAlign",to:value});}
  static set textBaseline(value){this.event({type:"set",prop:"textBaseline",to:value});}
  static set font(value){this.event({type:"set",prop:"font",to:value});}
  static set lineWidth(value){this.event({type:"set",prop:"lineWidth",to:value});}
  
  static translate(x,y){this.event({type:"translate",x:x,y:y});}
  static scale(x,y){this.event({type:"scale",x:x,y:y});}
  
  static save(){this.event({type:"save"});}
  static restore(){this.event({type:"restore"});}
}
//Draw but uses vector
export class Drawv extends Draw{
  static circle(vec,radius){
    this.event({type:"arc",x:vec.x,y:vec.y,radius:radius,from:0,to:Mathk.TAU,clockwise:true});
  }
  static arc(vec,radius,from,to,clockwise=true){
    this.event({type:"arc",x:vec.x,y:vec.y,radius:radius,from:from,to:to,clockwise:clockwise});
  }
  static lineTo(vec){
    this.event({type:"line",x:vec.x,y:vec.y,begin:false});
  }
  static moveTo(vec){
    this.event({type:"line",x:vec.x,y:vec.y,begin:true});
  }
  static fillRect(vec,size){
    this.event({type:"fillrect",x:vec.x,y:vec.y,w:size.x,h:size.y});
  }
  static clearRect(vec,size){
    this.event({type:"clearrect",x:vec.x,y:vec.y,w:size.x,h:size.y});
  }
  static strokeRect(vec,size){
    this.event({type:"strokerect",x:vec.x,y:vec.y,w:size.x,h:size.y});
  }
  static rect(vec,size){
    this.event({type:"rect",x:vec.x,y:vec.y,w:size.x,h:size.y});
  }
  static strokeText(text,vec){
    this.event({type:"text",draw:"stroke",text:text,x:vec.x,y:vec.y});
  }
  static fillText(text,vec){
    this.event({type:"text",draw:"fill",text:text,x:vec.x,y:vec.y});
  }
  static image(img,source,size,destination,dsize){
    if(arguments.length==3||arguments.length==2){
      size=size??new Vec(img.width,img.height);
      this.event({type:"image",draw:"normal",img:img,x:source.x,y:source.y,w:size.x,h:size.y});
    }else if(arguments.length==5){
      this.event({type:"image",draw:"crop",img:img,sx:source.x,sy:source.y,sw:size.x,sh:size.y,dx:destination.x,dy:destination.y,dw:dsize.x,dh:dsize.y});
    }
  }
  
  static translate(xy){this.event({type:"translate",x:xy.x,y:xy.y});}
  static scale(xy){this.event({type:"scale",x:xy.x,y:xy.y});}
}