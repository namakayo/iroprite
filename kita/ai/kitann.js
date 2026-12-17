import {Draw} from "../graphics/drawer.js";
import {Vec,Rot} from "../math/geom.js";
import {Randk} from "../math/mathk.js";

class Neuron{
  constructor(){
    this.value=0;
    this.links=new Map();
    this.bias=0;
  }
  createLinks(next){
    for(let i=0;i<next;i++){
      this.links.set(i,Mathk.rand2());
    }
  }
  normalize(){
    this.value=Math.tanh(this.value);
  }
}
export class Kitann{
  constructor(layers){
    //Structure: [Map,Map,...,Map]
    //Each layers (a Map) is a batch of neurons: {"0":Neuron,"1":Neuron,"2":Neuron,...}
    this.brain=this.createBrain(layers);
    //Learn rate
    this.L=0.1;
    this.targets=[];
    this.inputs=[];
  }
  //draw the brain for debugging
  draw(size=25){
    Draw.clear();
    for(let i=0;i<this.brain.length;i++){
      const layer=this.brain[i];
      const layero={};
      for(const [key,neuron] of layer){
        for(const [lkey,link] of neuron.links){
          Draw.set("lineWidth",Math.abs(link)*size/10+size/25);
          Draw.set("strokeStyle",Lib.rgCol(link));
          Draw.moveTo(getPos(i,key));
          Draw.lineTo(getPos(i+1,lkey));
          Draw.stroke();
        }
        Draw.set("lineWidth",size/25);
        Draw.set("strokeStyle","white");
        const value=neuron.value;
        const bias=neuron.bias;
        Draw.set("fillStyle",Lib.rgCol(value));
        Draw.circle(getPos(i,key),size/2);
        Draw.fill();
        Draw.stroke();
        Draw.arc(getPos(i,key),size/2,0,-value*Math.PI,value>0);
        Draw.set("lineWidth",size/7);
        Draw.stroke();
        Draw.moveTo(getPos(i,key));
        Draw.lineTo(Vec.add(getPos(i,key),new Vec(0,-bias*size/3)))
        Draw.stroke();
        if(i==this.brain.length-1){
          Draw.set("fillStyle","white");
          Draw.set("font",`${size/2}px Arial`);
          Draw.set("textBaseline","middle");
          Draw.fillText(value,getPos(this.brain.length,key));
        }
      }
    }
    function getPos(x,y){
      return new Vec(x*size*2+size,y*size*2+size);
    }
  }
  //console.log the brain
  log(){
    console.log("//")
    for(const layer of this.brain){
      const batch={};
      for(const [key,neuron] of layer){
        batch[key]={value:neuron.value,bias:neuron.bias,links:Lib.mapToObj(neuron.links)};
      }
      console.log(batch);
    }
    console.log("//")
  }
  //Forward propagate
  forward(){
    this.clear();
    for(let i=0;i<this.brain[0].size;i++){
      const n=this.brain[0].get(i);
      n.value=this.inputs[i];
    }
    for(let i=0;i<this.brain.length-1;i++){
      const layer=this.brain[i];
      for(const [key,neuron] of layer){
        if(i>0){
          neuron.value+=neuron.bias;
          neuron.normalize();
        }
        for(const [key,link] of neuron.links){
          const n=this.brain[i+1].get(key);
          n.value+=neuron.value*link;
        }
      }
    }
  }
  //Returns loss. Forward propagate before this!
  loss(){
    let error=0;
    for(let i=0;i<this.brain[this.brain.length-1].size;i++){
      const n=this.brain[this.brain.length-1].get(i);
      error+=Math.pow(this.targets[i]-n.value,2);
    }
    return error;
  }
  //Backpropagate
  backward(){
    for(let i=this.brain.length-1;i>0;i--){
      const layer=this.brain[i];
      const blayer=this.brain[i-1];
      for(const [key,neuron] of layer){
        for(const [bkey,bneuron] of blayer){
          const w=bneuron.links.get(key);
          this.forward();
          const lastLoss=this.loss();
          bneuron.links.set(key,w+lastLoss*this.L);
          this.forward();
          const derivative=lastLoss-this.loss();
          bneuron.links.set(key,w+derivative);
        }
        const b=neuron.bias;
        this.forward();
        const lastLoss=this.loss();
        neuron.bias=b+lastLoss*this.L;
        this.forward();
        const derivative=lastLoss-this.loss();
        neuron.bias=b+derivative;
      }
    }
  }
  //Make all neurons have value of 0
  clear(){
    for(const layer of this.brain){
      for(const [key,neuron] of layer){
        neuron.value=0;
      }
    }
  }
  train(dataset,amount=1000){
    for(let i=0;i<amount;i++){
      const data=dataset[Math.floor(Math.random()*dataset.length)];
      this.inputs=data.inputs;
      this.targets=data.targets;
      this.backward();
    }
  }
  defineTarget(task){
    this.forward();
    this.targets=task(this.inputs);
    return this.targets;
  }
  setInput(i,value){
    this.inputs[i]=value;
  }
  //Usage example: init([3,4,2])
  static createBrain(layers){
    const brain=[];
    for(let i=0;i<layers.length;i++){
      const batch=new Map();
      for(let j=0;j<layers[i];j++){
        const neuron=new Neuron();
        neuron.createLinks(layers[i+1]);
        neuron.bias=Lib.random2();
        batch.set(j,neuron);
      }
      brain.push(batch);
    }
    return brain;
  }
  static createDataset(task,taskInputs,amount=1000){
    const dataset=[];
    for(let i=0;i<amount;i++){
      const inputs=taskInputs()
      dataset.push({
        "inputs":inputs,
        "targets":task(inputs)
      });
    }
    return dataset;
  }
}