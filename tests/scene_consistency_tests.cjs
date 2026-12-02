const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sandbox={window:{}};
for(const file of ['question-parts.js','construction-board.js','tangent-solver.js','scene-audit.js','scene-merge.js','math-input.js','number-display.js','equation-builder.js','conic-parameter.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dist/'+file),'utf8'),sandbox);
const audit=sandbox.window.DongSceneAudit,construct=sandbox.window.DongConstruct;
for(const equation of ['y=2x+1','x=-1','x+y=2'])assert.equal(audit.inspect({type:'circle',r:1,showDynamic:false},'直线'+equation,[],construct).missingLines.length,0);
assert(audit.inspect({type:'circle',r:1,showDynamic:false},'直线l经过原点',[],construct).missingLines.includes('L'));
(async()=>{
  const {assemble}=await import('../dist/cloud-contract.mjs');
  const {safeConstructionScene}=await import('../dist/scene-contract.mjs');
  const {safeExternalScene}=await import('../dist/external-contract.mjs');
  let count=0;const check=f=>{f();count++;},copy=x=>JSON.parse(JSON.stringify(x));
  check(()=>{
    const raw={type:'circle',r:3,points:{U:[2,0],V:[0,0],W:[0,3]},constructions:[
      {id:'bis',op:'angle_bisector',refs:['U','V','W'],label:'l'},
      {id:'angle',op:'angle_measure',refs:['U','V','W'],label:'alpha'},
      {id:'foot',op:'foot',refs:['U','line:l'],label:'H'}
    ]};
    const result=safeConstructionScene(raw);
    assert.equal(result.valid,true,JSON.stringify(result.warnings));
    const engine=audit.frame(result.scene,construct).engine;
    assert.equal(engine.resolve('angle').value,90);
    const foot=engine.resolve('foot');
    assert(Math.abs(foot.x-1)<1e-9&&Math.abs(foot.y-1)<1e-9);
    raw.constructions[2].refs[1]='angle';
    assert.equal(safeConstructionScene(raw).valid,false,'A measurement cannot be used as a line');
    raw.constructions.pop();
    raw.constructions[1].refs[0]='bis';
    assert.equal(safeConstructionScene(raw).valid,false,'A line cannot be used as an angle endpoint');
  });
  check(()=>{
    const raw={type:'circle',r:2,h:4,k:-5,points:{P:[7,1]},constructions:[
      {id:'center',op:'circle_center',refs:['$conic'],label:'H'},
      {id:'segment',op:'segment',refs:['center','feature:P'],label:'HP'}
    ]};
    const accepted=safeConstructionScene(raw);
    assert.equal(accepted.valid,true,JSON.stringify(accepted.warnings));
    const center=audit.frame(accepted.scene,construct).engine.resolve('center');
    assert.deepEqual([center.x,center.y],[4,-5]);
    assert(audit.inspect(accepted.scene,'',[],construct).checks.some(c=>c.kind==='circle_center'&&c.passed));
    assert.equal(safeConstructionScene({...raw,type:'ellipse',a:3,b:2}).valid,false);
    raw.constructions[0].refs=['feature:P'];assert.equal(safeConstructionScene(raw).valid,false);
  });
  check(()=>{const raw={type:'circle',r:3,points:{U:[-2,0],V:[2,0],W:[0,2]},constructions:[{id:'bis',op:'perp_bisector',refs:['feature:U','feature:V'],label:'l'},{id:'circ',op:'circumcircle',refs:['feature:U','feature:V','feature:W'],label:'c'},{id:'bound',op:'point_on',refs:['circ'],t:0,label:'T'}]};const result=safeConstructionScene(raw);assert.equal(result.valid,true,JSON.stringify(result.warnings));assert.equal(result.scene.objects.length,3);raw.constructions[1].refs[2]='bis';assert.equal(safeConstructionScene(raw).valid,false,'Circle requires three points, not a line');});
  check(()=>{const scene={type:'circle',r:3,objects:[{id:'p',kind:'point',label:'P',x:1,y:2},{id:'q',kind:'point',label:'Q',x:2,y:1}],points:{P:[1,2]}};audit.prepare(scene,'已知f(1)=2，点P(1,2)。\n（1）求圆的方程。\n（2）连接PQ，点Q(2,1)。',[{index:1,body:'求圆的方程。'},{index:2,body:'连接PQ，点Q(2,1)。'}]);assert(!scene.objects[0].parts,'Function argument must not truncate shared givens');assert(!scene.pointParts.P);assert.deepEqual(Array.from(scene.objects[1].parts),[2]);});
  check(()=>{const scene={type:'circle',r:3,objects:[{id:'p',kind:'point',label:'P',x:1,y:2}],points:{}};audit.prepare(scene,'在（1）的条件下，点P(1,2)满足公共约束。',[{index:2,body:'连接PA。'}]);assert(!scene.objects[0].parts,'A reference is not a new question heading');});
  check(()=>assert.deepEqual(Array.from(audit.declared('点P_n与Q_{n-1}联动，初始点P₁(5,4)，点N₁₂(0,0)')),['P1','N12']));
  check(()=>assert.equal(audit.canonical('P₁₂′'),'P12′'));
  check(()=>assert.equal(audit.inspect({type:'circle',r:1,showDynamic:false,points:{},objects:[{id:'given-N',kind:'point',x:0,y:0,label:'N'}]},'点N(0,0)',[],construct).missing.length,0));
  const conic=sandbox.window.DongConicParameter;
  check(()=>{
    const raw={type:'circle',r:4,points:{K:[2,-1],L:[6,-1],J:[3,2]},constructions:[
      {id:'axisKL',op:'perp_bisector',refs:['feature:K','feature:L'],label:'s',parts:[1,2]},
      {id:'circleKLJ',op:'circumcircle',refs:['feature:K','feature:L','feature:J'],label:'w',part:2},
      {id:'footK',op:'foot',refs:['feature:K','line:s'],label:'H',part:1}
    ]};
    const allowed={partIndexes:new Set([1,2])};
    const model=safeExternalScene(raw,allowed);
    assert.equal(model.valid,true);
    assert.deepEqual(model.scene.objects[2].refs,['feature:K','axisKL']);
    const inspect=()=>audit.inspect(model.scene,'',[],construct);
    const report=inspect();
    assert(report.checks.every(c=>c.passed));
    const axis=report.checks.find(c=>c.kind==='perp_bisector'),circle=report.checks.find(c=>c.kind==='circumcircle');
    assert.deepEqual(Array.from(axis.parts),[1,2]);assert.equal(circle.part,2);
    model.scene.points.J=[3,-1];
    assert(inspect().invalid.includes('w'));
    model.scene.points.L=[2,-1];assert(inspect().invalid.includes('s'));
    model.scene.points.J=[-3,4];model.scene.points.L=[0,5];assert.equal(inspect().invalid.length,0);
    raw.constructions[0].refs[1]='circleKLJ';assert.equal(safeConstructionScene(raw,allowed).valid,false);
  });
  check(()=>{
    // A verified three-point circle replaces an earlier model circle while its
    // dependent path point retains the original stable object ID.
    const points={K:[-2,0],L:[2,0],J:[0,2]},nodes=[
      {id:'oldCircle',kind:'construction',op:'circle',refs:['feature:K','feature:L'],label:'w'},
      {id:'driver',kind:'construction',op:'point_on',refs:['oldCircle'],t:0,label:'T'}
    ];
    const target={type:'circle',r:4,points,objects:nodes,lines:[]};
    const verified={...target,objects:[{id:'newCircle',kind:'construction',op:'circumcircle',refs:['feature:K','feature:L','feature:J'],label:'w',source:'derived'}]};
    assert.equal(sandbox.window.DongSceneMerge.mergeDerived(target,verified),1);
    assert.equal(target.objects.length,2);assert.equal(target.objects.find(n=>n.id==='oldCircle').op,'circumcircle');
    const point=audit.frame(target,construct).engine.resolve('driver');
    assert.equal(point.x,2);assert.equal(point.y,0);
  });
  const target={objects:[{id:'ai-M',op:'midpoint',label:'M',refs:['feature:A','feature:B']},{id:'ai-extra',op:'segment',label:'AM',refs:['feature:A','ai-M']}],lines:[{id:'axis-clash',kind:'slope',m:1,b:3,label:'hiddenAxis'}]};
  const exact={objects:[{id:'verifiedM',op:'intersection',label:'M',refs:['verifiedAB','native-axis'],source:'derived'},{id:'verifiedAB',op:'line',label:'AB',refs:['feature:A','feature:B'],source:'derived'}],lines:[{id:'native-axis',kind:'slope',m:0,b:0,label:'hiddenAxis',visible:false}]};
  check(()=>assert.equal(sandbox.window.DongSceneMerge.mergeDerived(target,exact),3));
  check(()=>assert.deepEqual(Array.from(target.objects.find(n=>n.label==='M').refs),['verifiedAB','axis-clash']));
  check(()=>assert.equal(target.objects.find(n=>n.label==='M').id,'ai-M','Preserve existing ID used by additional model objects'));
  check(()=>assert.deepEqual(Array.from(target.objects.find(n=>n.id==='ai-extra').refs),['feature:A','ai-M']));
  check(()=>assert.equal(target.lines.find(n=>n.id==='axis-clash').m,0));
  check(()=>assert.equal(target.lines.find(n=>n.id==='axis-clash').visible,false));
  check(()=>assert.equal(target.objects.filter(n=>n.label==='M').length,1));
  check(()=>assert.equal(sandbox.window.DongSceneMerge.mergeDerived(target,exact),3));
  check(()=>assert.equal(target.objects.length,3,'Repeated merge does not duplicate objects'));
  const keep=sandbox.window.DongSceneMerge.keepAuxiliaries;
  const base={type:'ellipse',a:2,b:1,h:0,k:0,dynamicLine:true,showDynamic:true,lineThrough:'point:P',
    dynamicIntersectionLabels:['A','B'],points:{P:[1,0],X:[2,2]},pointParts:{X:[2]},objects:[],lines:[]};
  const segment=(id,refs,extra={})=>({id,label:id,kind:'construction',op:'segment',refs,...extra});
  const cloudScene={...base,provenance:{validatedConstructions:true},objects:[
    segment('PX',['feature:P','feature:X']),
    segment('XP',['feature:X','feature:P']),
    segment('zero',['feature:P','feature:P']),
    segment('auxA',['feature:P','feature:A'])
  ]};
  const parts=[{index:1},{index:2}];
  check(()=>{
    const scene=copy(base),result=keep(scene,cloudScene,parts,audit,construct);
    assert.deepEqual(Array.from(result.accepted),['PX','auxA']);
    assert.deepEqual(Array.from(scene.objects[0].parts),[2]);
    assert.deepEqual(Array.from(result.archived.map(item=>item.label)),['XP','zero']);
    assert.equal(cloudScene.objects[0].parts,undefined,'Archive remains untouched');
  });
  check(()=>{
    const scene=copy(base),result=keep(scene,{...cloudScene,a:3},parts,audit,construct);
    assert.equal(scene.objects.length,0);
    assert(result.archived.every(item=>item.reason.includes('坐标系')));
  });
  check(()=>{
    const scene=copy(base),reply={...cloudScene,points:{...cloudScene.points,P:[1.1,0]},objects:[
      segment('point-changed',['feature:P','feature:O']),segment('chord-changed',['feature:A','feature:B'])
    ]};
    const result=keep(scene,reply,parts,audit,construct);
    assert.equal(result.accepted.length,0,'A changed point invalidates the chord origin and both intersection references');
  });
  const sourced=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/sourced-exam-additions.json'),'utf8')).items.find(q=>q.id==='2022-beijing-12');
  const inferred=conic.infer(sourced.question);
  check(()=>assert.equal(inferred.parameterSolution.value,-3));
  check(()=>assert.equal(inferred.orientation,'vertical'));
  check(()=>assert(conic.checks(inferred.parameterSolution).every(c=>c.status==='verified')));
  check(()=>assert.match(conic.solvePart({body:sourced.question},inferred.parameterSolution).answer,/m=-3/));
  check(()=>assert.equal(conic.solvePart({body:'求三角形面积'},inferred.parameterSolution),null));
  // Algebra property cases are not new example problems or answer lookup entries.
  for(const c of [1,2,3])for(const slope of [0.5,1,2])for(const axis of ['x','y']){
    const input=axis==='x'?`双曲线 x²/m+${c}y²=1 的渐近线 y=±${slope}x，求 m`:`双曲线 ${c}x²-y²/m=1 的渐近线 y=±${slope}x，求 m`;
    const scene=conic.infer(input),expected=axis==='x'?-1/(c*slope**2):slope**2/c;
    check(()=>assert(Math.abs(scene.parameterSolution.value-expected)<1e-10));
    check(()=>assert(conic.checks(scene.parameterSolution).every(v=>v.status==='verified')));
  }
  for(const unsupported of ['双曲线 y²+x²/m=1，求 m','双曲线 x²/a²-y²/b²=1 的渐近线 y=±2x','双曲线 x²/x+y²=1 的渐近线 y=±2x','双曲线 y²+x²/m=1(m>0) 的渐近线 y=±2x','双曲线 y²-x²/m=1(m<0) 的渐近线 y=±2x','双曲线 y²+x²/m=1 的渐近线 y=±0x'])check(()=>assert.equal(conic.infer(unsupported),null));
  const question='已知圆 C：x²+y²=4，点 P(3,0)。过点 P 作圆的两条切线，切点分别为 A、B。（1）求切线。（2）设线段 AB 的中点为 N，求点 N 的坐标。（3）求三角形 PAB 的面积。';
  const raw={type:'circle',r:2,dynamicLine:false,points:{P:[3,0]},constructions:[
    {id:'contactA',op:'ellipse_tangent_point',refs:['feature:P','$conic'],branch:0,label:'A'},
    {id:'contactB',op:'ellipse_tangent_point',refs:['feature:P','$conic'],branch:1,label:'B'},
    {id:'tangentA',op:'tangent',refs:['contactA','$conic'],label:'tA',parts:[1,3]},
    {id:'tangentB',op:'tangent',refs:['contactB','$conic'],label:'tB',parts:[1,3]},
    {id:'midAB',op:'midpoint',refs:['contactA','contactB'],label:'N',part:2}]};
  const response={scene:raw,parts:[1,2,3].map(index=>({index,status:'answered',answer:'测试占位，不是能力验收',steps:['仅供协议测试']}))};
  const cloud=assemble(response,question,'fixture'),external=safeExternalScene(raw);
  check(()=>assert.equal(cloud.scene.objects.length,5,'Cloud must not discard answer constructions'));
  check(()=>assert.deepEqual(cloud.scene.objects,external.scene.objects));
  check(()=>assert.equal(cloud.scene.showDynamic,false));
  const named=safeConstructionScene({type:'ellipse',a:2,b:1,dynamicLine:true,dynamicIntersectionLabels:['B','C'],points:{A:[0,1],P:[-2,1]},constructions:[{id:'AB',op:'line',refs:['feature:A','feature:B'],label:'AB'}]});
  check(()=>assert.equal(named.valid,true));
  check(()=>assert.deepEqual(named.scene.points.A,[0,1]));
  check(()=>assert.deepEqual(named.scene.dynamicIntersectionLabels,['B','C']));
  check(()=>assert.deepEqual(cloud.scene.objects.find(n=>n.id==='tangentA').parts,[1,3]));
  check(()=>assert.equal(audit.visible(cloud.scene.objects[2],1),true));
  check(()=>assert.equal(audit.visible(cloud.scene.objects[2],2),false));
  check(()=>assert.equal(audit.visible(cloud.scene.objects[2],3),true));
  check(()=>assert.equal(audit.visible({...cloud.scene.objects[2],visible:false},null),false));
  check(()=>assert.equal(audit.visible({part:2,parts:[1,3]},1),false,'Explicit user binding takes precedence'));
  audit.prepare(cloud.scene,question,cloud.parts);
  const report=audit.inspect(cloud.scene,question,cloud.parts,construct);
  check(()=>assert.equal(report.missing.length,0,JSON.stringify(report)));
  check(()=>assert.equal(report.invalid.length,0,JSON.stringify(report)));
  check(()=>assert.equal(report.checks.filter(c=>c.passed&&c.kind==='tangent').length,2));
  check(()=>assert.equal(report.checks.filter(c=>c.passed&&c.kind==='midpoint').length,1));
  check(()=>assert.match(report.note,/不是一般性证明/));
  const missing=copy(cloud.scene);missing.objects=missing.objects.filter(n=>n.label!=='N');
  check(()=>assert(audit.inspect(missing,question,cloud.parts,construct).missing.includes('N')));
  const noTangent=copy(cloud.scene);noTangent.objects=noTangent.objects.filter(n=>n.op!=='tangent');
  check(()=>assert(audit.inspect(noTangent,question,cloud.parts,construct).missingLines.some(s=>s.includes('两条切线'))));
  check(()=>assert(audit.declared('连接 A′B，设 A′ 为点 A 关于 x 轴的对称点。').includes('A′')));
  check(()=>assert(!audit.declared('已知椭圆 C：x²/4+y²=1。').includes('C')));
  check(()=>assert(audit.declared('左焦点 F_1(-1,0)，交于 A、B 两点。').includes('F1')));
  const dependencies={type:'circle',r:2,points:{P:[3,0]},objects:[{id:'moving',op:'point_on',refs:['$conic'],label:'M'},{id:'n',op:'midpoint',refs:['moving','feature:P'],label:'N',parts:[2,3]}]};
  audit.prepare(dependencies,'已知圆，点 P(3,0)。（1）求方程。（2）求点 N。（3）求点 N 的轨迹。',[{index:1,body:'求方程'},{index:2,body:'求点 N'},{index:3,body:'求点 N 的轨迹'}]);
  check(()=>assert.deepEqual(Array.from(dependencies.objects[0].parts),[2,3]));
  check(()=>assert.equal(audit.visible(dependencies.objects[0],1),false));
  check(()=>assert.equal(audit.visible(dependencies.objects[0],3),true));
  check(()=>assert.equal(dependencies.pointParts.P,undefined,'P is a common given point'));
  for(const reason of ['没有标准方程，因此条件不足','图形不唯一，无法解答','需要确定动直线的斜率','原题缺少条件']){
    const result=assemble({parts:[{index:0,answer:reason,status:'needs_information',steps:['未能建模']}]},'求动线构造的定值','fixture');
    check(()=>assert.equal(result.parts[0].status,'partial'));
    check(()=>assert.equal(result.parts[0].model_answer,reason));
    check(()=>assert.equal(result.verification.counts.unresolved,1));
  }
  const claim=assemble({parts:[{index:0,status:'needs_information',answer:'缺少半径',steps:['讨论两种情况'],missing_conditions:['圆的半径'],nonuniqueness_examples:[{conditions:['圆心为原点，半径为1'],answer:'面积为π'},{conditions:['圆心为原点，半径为2'],answer:'面积为4π'}]}]},'圆心为原点，求圆的面积','fixture');
  check(()=>assert.equal(claim.parts[0].status,'needs_information'));
  check(()=>assert.equal(claim.parts[0].verification.verified,false,'A model certificate is still unverified'));
  for(const change of [
    {constructions:[{id:'code',op:'eval',refs:[]}]},
    {constructions:[{id:'missing',op:'midpoint',refs:['unknown','feature:P']}]},
    {constructions:[{id:'a',op:'point_on',refs:['a'],label:'A',t:0}]},
    {constructions:[{id:'a',op:'point_on',refs:['$conic'],label:'P',t:0}]},
    {points:{P:[Infinity,0]}},
    {constructions:[{id:'a',op:'point_on',refs:['$conic'],label:'A',t:'sqrt(2)'}]}
  ]){
    check(()=>assert.equal(safeConstructionScene({...raw,...change}).valid,false));
    check(()=>assert.equal(assemble({...response,scene:{...raw,...change}},question,'fixture').scene,null));
  }
  console.log('PASS scene consistency: '+count+' cloud/clipboard parity, missing-points, numerical checks, shared-layer, false-insufficiency and unsafe-graph checks');
})().catch(error=>{console.error(error);process.exitCode=1;});
