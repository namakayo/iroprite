//Quoteless JSON, i dont know a better way to name this
export class QJSON{
  static parse(str){
    return Object.fromEntries(
      str.split(",").map(pair=>{
        const [key,value]=pair.split(":").length==2?pair.split(":"):[pair,true];
        return [key.trim(),isNaN(value)?(value.trim()==="false"?false:(value.trim()==="true"?true:value.trim())):Number(value)];
      })
    );
  }
}