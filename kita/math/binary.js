export class Binary{
 static getBit(int,at){
    return (int>>at)&1;
  }
  static setBit(int,at,to){
    if(to){
      return activateBit(int,at);
    }else{
      return clearBit(int,at);
    }
  }
  static activateBit(int,at){
    return n|(1<<at);
  }
  static clearBit(int,at){
    return n&~(1<<at);
  }
  static toggleBit(int,at){
    return n^(1<<at);
  }
}