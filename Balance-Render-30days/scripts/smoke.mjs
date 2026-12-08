import assert from 'node:assert/strict';

const base=process.env.BALANCE_TEST_API || 'http://localhost:5000/api';
const day=new Date().toISOString().slice(0,10);
const suffix=Date.now()+'-'+Math.random().toString(36).slice(2,8);
const password='Balance-smoke-local-7!';
const users=[];
async function request(method, path, body, token, expected=200) {
  const response=await fetch(base+path,{
    method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined,
  });
  const text=await response.text();
  assert.equal(response.status,expected,method+' '+path+' '+text.slice(0,350));
  return text?JSON.parse(text):undefined;
}
async function signup(label) {
  const email=label+'-'+suffix+'@balance.test';
  const session=await request('POST','/auth/register',{email,password,fullName:'Проверка '+label});
  users.push({...session,email});
  return session;
}
const profile={
  age:30,gender:'female',height:170,currentWeight:70,targetWeight:65,activityLevel:1.375,goal:'lose',
  budget:3500,foodPreferences:'any',allergies:'орехи',intolerances:'',meals:3,protectedContext:false,aiConsent:false,
};
try {
  await request('GET','/health');
  const guestCatalog=await request('GET','/products');
  assert.ok(guestCatalog.length>=100);
  assert.ok(guestCatalog.every(x=>x.isDemo));
  const account=await signup('member');
  const other=await signup('second');
  await request('GET','/diary?date='+day,null,null,401);
  await request('GET','/admin/statistics',null,account.token,403);
  const login=await request('POST','/auth/login',{email:users[0].email,password});
  assert.equal(login.user.id,account.user.id);
  const {token}=login;
  const calculated=await request('POST','/calculators',profile);
  assert.equal(calculated.bmr,1452);
  assert.ok(calculated.calories<calculated.tdee);
  assert.equal((await request('POST','/calculators',{...profile,age:16})).personalized,false);
  await request('PUT','/profile',profile,token);
  const chicken=(await request('GET','/products/search?q='+encodeURIComponent('куриная')))[0];
  assert.ok(chicken?.name.startsWith('Куриная'));
  assert.ok((await request('GET','/products/search?q='+encodeURIComponent('грешка'))).some(x=>x.name.includes('Гречка')));
  const entry=await request('POST','/diary/items',{date:day,mealType:1,productId:chicken.id,quantityGrams:150},token);
  assert.equal(entry.totals.calories,chicken.calories*1.5);
  await request('PUT','/diary/items/'+entry.id,{quantityGrams:100},other.token,404);
  await request('PUT','/diary/items/'+entry.id,{quantityGrams:125},token);
  await request('POST','/water',{date:day,amountMl:250},token);
  await request('POST','/weight',{date:day,weight:69.8},token);
  await request('POST','/activity',{date:day,activityType:'Ходьба',duration:30,intensity:'normal',steps:3500},token);
  const analytics=await request('GET','/statistics?date='+day+'&days=7',null,token);
  assert.equal(analytics.waterToday,250);
  assert.equal(analytics.series.at(-1).weight,69.8);
  assert.equal(analytics.series.at(-1).activity,30);
  assert.equal(analytics.weeks.at(-1).steps,3500);
  assert.equal((await request('GET','/statistics?date='+day+'&days=0',null,token)).series.length,1);
  assert.equal(analytics.meals.length,1);
  assert.deepEqual(await request('GET','/diary?date='+day,null,other.token),[]);
  const plan=await request('POST','/mealplans/generate',{startDate:day,days:3,maxMinutes:45,available:''},token);
  assert.equal(plan.items.length,9);
  const planAgain=(await request('GET','/mealplans',null,token))[0];
  assert.equal(planAgain.id,plan.id);
  await request('PUT','/favorites/recipes/'+plan.items[0].recipe.id+'?enabled=true',null,token,204);
  assert.equal((await request('GET','/favorites',null,token)).recipes.length,1);
  await request('POST','/mealplans/'+plan.id+'/shopping',null,token,204);
  const list=await request('GET','/shopping',null,token);
  assert.ok(list.length>1);
  await request('POST','/mealplans/'+plan.id+'/shopping',null,token,204);
  assert.equal((await request('GET','/shopping',null,token)).length,list.length);
  await request('POST','/mealplans/'+plan.id+'/items/'+plan.items[0].id+'/diary',null,token,204);
  const chat=await request('POST','/ai/chat',{date:day,message:'Какие продукты богаты белком?',language:'ru'},token);
  assert.equal(chat.mode,'local');
  assert.ok(chat.message.message.length>10);
  assert.equal((await request('GET','/ai/history/'+chat.sessionId,null,token)).length,2);
  await request('GET','/ai/history/'+chat.sessionId,null,other.token,404);
  await request('DELETE','/ai/history/'+chat.sessionId,null,token,204);
  await request('PUT','/reminders',{kind:'water',time:'11:00',enabled:true},token,204);
  const first=await request('GET','/notifications?date='+day+'&time=12:00',null,token);
  const second=await request('GET','/notifications?date='+day+'&time=12:00',null,token);
  assert.equal(first[0].id,second[0].id);
  await request('PUT','/notifications/'+first[0].id,null,token,204);
  if (process.env.BALANCE_TEST_ADMIN_EMAIL && process.env.BALANCE_TEST_ADMIN_PASSWORD) {
    const administrator=await request('POST','/auth/login',{email:process.env.BALANCE_TEST_ADMIN_EMAIL,password:process.env.BALANCE_TEST_ADMIN_PASSWORD});
    const adminToken=administrator.token;
    assert.equal(administrator.user.role,'Admin');
    const totals=await request('GET','/admin/statistics',null,adminToken);
    assert.ok(totals.recipes>=30);
    const sample=await request('POST','/products',{...chicken,name:'Тестовый продукт '+suffix},adminToken,201);
    const updated=await request('PUT','/products/'+sample.id,{...sample,price:123},adminToken);
    assert.equal(updated.price,123);
    await request('DELETE','/products/'+sample.id,null,adminToken,204);
  }
  console.log('PASS: registration, login, access roles, user isolation, calculators, catalog and fuzzy search, diary, tracking, analytics, plans, favorites, shopping, local AI, reminders');
} finally {
  for (const user of users) {
    await request('DELETE','/auth/me',{email:user.email,password},user.token,204);
    await request('GET','/auth/me',null,user.token,401);
  }
}

