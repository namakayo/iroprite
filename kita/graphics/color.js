import {Mathk} from "../math/mathk.js";

export class Color{
  constructor(r,g,b,a=1){
    this.r=Mathk.clamp(r,0,1);
    this.g=Mathk.clamp(g,0,1);
    this.b=Mathk.clamp(b,0,1);
    this.a=Mathk.clamp(a,0,1);
  }
  static rgb(r,g,b,a=1){
    return new Color(r,g,b,a);
  }
  static rgba(r,g,b,a){
    return new Color(r,g,b,a);
  }
  static gray(value,a=1){
    return new Color(value,value,value,a)
  }
  static validHex(hex){
    hex=hex.replace("#","");
    return /^(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(hex);
  }
  static hex(hex){
    hex=hex.replace("#","");
    if(hex.length==3||hex.length==4){
      hex=hex.split("").map(x=>x+x).join("");
    }
    if(hex.length==8){
      const a=parseInt(hex.slice(6,8),16);
      return new Color(
        parseInt(hex.slice(0,2),16)/255,
        parseInt(hex.slice(2,4),16)/255,
        parseInt(hex.slice(4,6),16)/255,
        a
      );
    }
    if(hex.length!=6){
      throw new Error("invalid hex");
    }
    return new Color(
      parseInt(hex.slice(0,2),16)/255,
      parseInt(hex.slice(2,4),16)/255,
      parseInt(hex.slice(4,6),16)/255
    );
  }
  toHex(){
    let hex=[this.r,this.g,this.b].map(x=>Math.round(x*255).toString(16).padStart(2,"0")).join("");
    if(this.a<1){
      hex+=Math.floor(this.a*255).toString(16).padStart(2,"0");
    }
    return `#${hex}`;
  }
  a(value){
    this.a=value;
    return this;
  }
  static transparent(){
    return Color.rgba(1,1,1,0);
  }
  static white(){
    return Color.rgb(1,1,1);
  }
  
  toHsl(){
    return Color.rgbToHsl(this.r,this.g,this.b);
  }
  
  static rgbToHsl(r,g,b){
    const max=Math.max(r,g,b);
    const min=Math.min(r,g,b);
    const d=max-min;
    const l=(max+min)/2;
    let h=0,s=0;
    if(d!=0){
      s=d/(1-Math.abs(2*l-1));
      if(max==r){
        h=(((g-b)/d))%6;
      }else if(max==g){
        h=((b-r)/d)+2;
      }else{
        h=((r-g)/d)+4;
      }
      h*=60;
      if(h<0)h+=360;
    }
    h/=360;
    return {h,s,l};
  }
  static hslToRgb(h,s,l){
    const c=(1-Math.abs(2*l-1))*s;
    const x=c*(1-Math.abs((h*6)%2-1));
    const m=l-c/2;
    let r,g,b;
    if(h<1/6){
      [r,g,b]=[c,x,0];
    }else if(h<2/6){
      [r,g,b]=[x,c,0];
    }else if(h<3/6){
      [r,g,b]=[0,c,x];
    }else if(h<4/6){
      [r,g,b]=[0,x,c];
    }else if(h<5/6){
      [r,g,b]=[x,0,c];
    }else{
      [r,g,b]=[c,0,x];
    }
    return Color.rgb(r+m,g+m,b+m);
  }
  static hslToHsv(h,s,l){
    const v=l+s*Math.min(l,1-l);
    const hsv={
      h:h,
      s:v===0?0:2*(1-l/v),
      v:v
    }
    return hsv;
  }
  static hsvToHsl(h,s,v){
    const l=v*(1-s/2);
    const sl=l===0||l===1?0:(v-l)/Math.min(l,1-l);
    const hsl={
      h,
      s:sl,
      l
    };
    return hsl;
  }
  multiplyLightInPlace(amount){
    rgb=Color.multiplyLight(this,amount);
    this.r=rgb.r;
    this.g=rgb.g;
    this.b=rgb.b;
    return this;
  }
  static multiplyLight(color,amount){
    const hsl=color.toHsl();
    hsl.l*=amount;
    const rgb=Color.hslToRgb(hsl.h,hsl.s,hsl.l);
    
    return new Color(rgb.r,rgb.g,rgb.b);
  }
}