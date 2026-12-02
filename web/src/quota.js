export class Quota {
  constructor(state,env) { this.state=state; this.env=env; }
  async fetch() {
    const limit=Math.max(1,Math.min(1000,Number(this.env.DAILY_AI_LIMIT)||60));
    const day=new Date().toISOString().slice(0,10);
    const allowed=await this.state.storage.transaction(async tx=>{
      const current=await tx.get('daily')||{day,count:0};
      if(current.day!==day){current.day=day;current.count=0;}
      if(current.count>=limit)return false;
      current.count++;await tx.put('daily',current);return true;
    });
    return new Response(null,{status:allowed?204:429});
  }
}
