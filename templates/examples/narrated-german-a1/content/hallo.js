window.SCENES = window.SCENES || [];

window.SCENES.push({
  id: 'greet', chapter: 'At the café', title: 'Say hello',
  html: `<h2>Say hello</h2>
    <div class="row grow center">
      <div class="card" data-on="1"><div class="big" lang="de">Guten Morgen</div><p class="sub">good morning</p></div>
      <div class="card" data-at="2" data-on="2"><div class="big" lang="de">Guten Tag</div><p class="sub">good day</p></div>
    </div>`,
  steps: [
    'You walk into a café in the morning.',
    'You say [de:Guten Morgen], which means good morning.',
    'Later in the day, say [de:Guten Tag] instead.'
  ]
});

window.SCENES.push({
  id: 'order', chapter: 'At the café', title: 'Order a coffee',
  html: `<h2>Order a coffee</h2>
    <div class="row grow center" lang="de">
      <span class="card big" data-on="0">Ich hätte gern</span>
      <span class="card big" data-at="1" data-on="1">einen Kaffee</span>
      <span class="card big" data-at="2" data-on="2">bitte</span>
    </div>`,
  steps: [
    'To order, start with [de:Ich hätte gern], I would like.',
    'Then name the drink: [de:einen Kaffee].',
    'Finish with [de:bitte], please, to stay polite.'
  ],
  quiz: {
    q: 'Which sentence orders a coffee politely?',
    options: ['Ich bin ein Kaffee, bitte.', 'Ich hätte gern einen Kaffee.', 'Ich habe Kaffee getrunken.'],
    answer: 1,
    why: '“Ich hätte gern” means “I would like”. Kaffee is masculine, so it takes “einen” here.'
  }
});

window.SCENES.push({
  id: 'thanks', chapter: 'At the café', title: 'Thanks and goodbye',
  html: `<h2>Thanks and goodbye</h2>
    <div class="col grow center">
      <div class="chip" data-on="0"><span lang="de">Danke schön</span> thank you very much</div>
      <div class="chip" data-at="1" data-on="1"><span lang="de">Bitte schön</span> you are welcome</div>
      <div class="chip" data-at="2" data-on="2"><span lang="de">Tschüss</span> bye</div>
    </div>`,
  steps: [
    'The coffee arrives, and you say [de:Danke schön].',
    'The answer is often [de:Bitte schön].',
    'When you leave, say [de:Tschüss].'
  ],
  explore: 'Your turn: say all three out loud'
});
