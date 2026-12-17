import {Mathk} from "../math/mathk.js";
import {Vec} from "../math/geom.js";

export class Pointer{
  constructor(node,useVec=false){
    this.node=node;
    this.useVec=useVec;
    this.start=new Function();
    this.move=new Function();
    this.end=new Function();
    this.holdThreshold=100;
    this.holdTimer;
    this.holded=new Function();
    this.touches=new Map(); //Stores all touches position
    this.touchesOrigin=new Map(); //Stores all touches first position (does not update on move/end)
    this.limit=true;
    node.addEventListener("pointerdown",(e)=>{
      e.preventDefault();
      const ex=this.limit?Mathk.clamp(e.offsetX,0,node.width):e.offsetX;
      const ey=this.limit?Mathk.clamp(e.offsetY,0,node.height):e.offsetY;
      if(this.useVec){
        const now=new Vec(ex,ey);
        this.touches.set(e.pointerId,now);
        this.touchesOrigin.set(e.pointerId,now);
        this.start(now,e.pointerId);
      }else{
        this.touches.set(e.pointerId,{x:ex,y:ey});
        this.touchesOrigin.set(e.pointerId,{x:ex,y:ey});
        this.start(ex,ey,e.pointerId);
      }
      this.holdTimer=setTimeout(()=>{
        if(this.useVec){
          const now=new Vec(ex,ey);
          this.holded(now,e.pointerId);
        }else{
          this.holded(ex,ey,e.pointerId);
        }
      },this.holdThreshold);
    });
    node.addEventListener("pointermove",(e)=>{
      e.preventDefault();
      const ex=this.limit?Mathk.clamp(e.offsetX,0,node.width):e.offsetX;
      const ey=this.limit?Mathk.clamp(e.offsetY,0,node.height):e.offsetY;
      if(this.touches.has(e.pointerId)){
        if(this.useVec){
          const last=this.touches.get(e.pointerId);
          const now=new Vec(ex,ey);
          const d=Vec.sub(now,last);
          this.touches.set(e.pointerId,now);
          this.move(now,e.pointerId,d);
        }else{
          const last=this.touches.get(e.pointerId);
          const dx=ex-last.x;
          const dy=ey-last.y;
          this.touches.set(e.pointerId,{x:ex,y:ey,lastX:e.offsetX,lastY:e.offsetY});
          this.move(ex,ey,e.pointerId,dx,dy);
        }
      }
    });
    
    this.endevent=function(e){
      const ex=this.limit?Mathk.clamp(e.offsetX,0,node.width):e.offsetX;
      const ey=this.limit?Mathk.clamp(e.offsetY,0,node.height):e.offsetY;
      if(this.useVec){
        const now=new Vec(ex,ey);
        this.end(now,e.pointerId);
      }else{
        this.end(ex,ey,e.pointerId);
      }
      this.touches.delete(e.pointerId);
      this.touchesOrigin.delete(e.pointerId);
      clearTimeout(this.holdTimer);
    }
    node.addEventListener("pointerup",(e)=>{
      e.preventDefault();
      this.endevent(e);
    });
    node.addEventListener("pointercancel",(e)=>{
      e.preventDefault();
      this.endevent(e);
    });
  }
}