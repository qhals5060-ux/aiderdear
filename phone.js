function clock(){
  const date = new Date();
  document.getElementById('time').textContent = date.getHours() + ':' + String(date.getMinutes()).padStart(2,'0');
  document.getElementById('day').textContent = (date.getMonth()+1)+'월 '+date.getDate()+'일 ('+'일월화수목금토'[date.getDay()]+')';
}
clock();
setInterval(clock,15000);
for (const link of document.querySelectorAll('a[target="phone"]')) link.addEventListener('click',()=>{
  if (matchMedia('(max-width:860px)').matches) window.scrollTo(0,0);
});
