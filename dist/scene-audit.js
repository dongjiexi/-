/* Data-only diagram coverage and part visibility; numerical checks are NOT proofs. */
(function(root){
  'use strict';
  const canonical=s=>String(s||'').replace(/\\(?:prime)/g,'′').replace(/'/g,'′').replace(/[_{}\s]/g,'').replace(/[₀₁₂₃₄₅₆₇₈₉]/g,c=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(c)).toUpperCase();
  const plain=s=>String(s||'').replace(/\\(?:left|right|,|;|!)/g,'').replace(/\\(?:triangle|Delta)/g,'△').replace(/\\prime/g,'′').replace(/[_{}$\s]/g,'').replace(/'/g,'′');
  const pointOps=new Set(['circle_center','point_on','inverse','midpoint','reflect_axis','reflect_center','foot','ellipse_tangent_point','intersection','second_intersection']);
  const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  function declared(text){
    // A symbolic family P_n is not a distinct point named P. Numeric indices
    // remain concrete names, including multi-digit/subscripted ones.
    const s=plain(text),names=new Set(),n="([A-Z](?:[0-9₀₁₂₃₄₅₆₇₈₉]+)?[′]?)(?![a-z0-9₀₁₂₃₄₅₆₇₈₉])";
    const add=value=>{if(value)names.add(canonical(value));};
    for(const re of [new RegExp('(?:定点|动点|点|焦点|顶点|中点|切点)'+n,'g'),new RegExp(n+'[（(][^()（）]{1,50}[,，][^()（）]{1,50}[）)]','g'),new RegExp('(?:交于(?:不同的)?(?:两点|点)?|切点(?:分别)?为|中点(?:记)?为|对称点(?:记)?为)'+n+'(?:[、,，和与及]'+n+')?','g'),new RegExp(n+'(?:为|是)(?:点|线段|弦|三角形)','g')])for(const m of s.matchAll(re)){add(m[1]);add(m[2]);}
    for(const m of s.matchAll(/(?:△|三角形|四边形|矩形|平行四边形|正方形)([A-Z]{3,4})(?![A-Z])/g))for(const c of m[1])add(c);
    for(const m of s.matchAll(new RegExp('(?:连接|连结|直线|线段)'+n+n,'g'))){add(m[1]);add(m[2]);}
    for(const m of s.matchAll(new RegExp(n+'(?:为|是)(?:线段|弦)?'+n+n+'的?中点','g'))){add(m[1]);add(m[2]);add(m[3]);}
    for(const m of s.matchAll(new RegExp('(?:垂足|交点)(?:记为|为|是)(?:点)?'+n,'g')))add(m[1]);
    for(const m of s.matchAll(new RegExp('(?:点)?'+n+'(?:为|是)(?:点)?'+n+'关于(?:[xy]轴|(?:点)?'+n+')的?对称点','g'))){add(m[1]);add(m[2]);add(m[3]);}
    for(const m of s.matchAll(new RegExp('(?:点)?'+n+'关于(?:[xy]轴|(?:点)?'+n+')的?对称点(?:为|是|记为)(?:点)?'+n,'g'))){add(m[1]);add(m[2]);add(m[3]);}
    for(const m of s.matchAll(new RegExp('交(?:[A-Z])?于(?:另一个|另一|另外一)?点'+n,'g')))add(m[1]);
    return [...names];
  }
  function visible(item,active){
    if(item?.visible===false)return false;
    if(active==null||Number(active)===0)return true;
    if(item?.part!=null)return Number(item.part)===Number(active);
    return !Array.isArray(item?.parts)||!item.parts.length||item.parts.some(p=>Number(p)===Number(active));
  }
  // Use the same named features and moving intersections as the board, including
  // translated centres and secondary chords. This is a frame, never a proof.
  function frame(scene,construct){
    const h=Number(scene.h)||0,k=Number(scene.k)||0,v=scene.orientation==='vertical';
    const curve=scene.type==='circle'?{q:{A:1,B:0,C:1,D:-2*h,E:-2*k,F:h*h+k*k-scene.r**2},pointAt:t=>({x:h+scene.r*Math.cos(t),y:k+scene.r*Math.sin(t)})}:construct.conicShape({...scene,conicType:scene.type});
    if(!curve?.q)return null;
    const fs=[],add=(name,x,y,kind='point')=>{const index=fs.findIndex(p=>p.name===name),p={name,x,y,kind};if(index>=0)fs[index]=p;else fs.push(p);};
    if(scene.type==='parabola'){
      const c=scene.p*(scene.direction||1);add('O',0,0);add('V',h,k,'vertex');add('F',h+(v?0:c),k+(v?c:0),'focus');
    }else{
      add('O',h,k,'center');
      if(scene.type!=='circle'){
        const c=scene.type==='ellipse'?Math.sqrt(scene.a**2-scene.b**2):Math.hypot(scene.a,scene.b);
        for(const [name,d,kind] of [['F₁',-c,'focus'],['F₂',c,'focus'],['A₁',-scene.a,'vertex'],['A₂',scene.a,'vertex']])add(name,h+(v?0:d),k+(v?d:0),kind);
      }
    }
    const baseFeatures=fs.slice();
    for(const [name,p] of Object.entries(scene.points||{})){
      const binding=scene.pointBindings?.[name],source=binding==='center'?{x:h,y:k}:baseFeatures.find(f=>f.name===({focus1:scene.type==='parabola'?'F':'F₁',focus2:scene.type==='parabola'?'F':'F₂',vertex:'V'}[binding]));
      if(!binding||source)add(name,source?.x??p[0],source?.y??p[1]);
    }
    let origin={x:h,y:k};
    if(scene.lineThrough?.startsWith('point:'))origin=fs.find(p=>p.name===scene.lineThrough.slice(6))||origin;
    else if(scene.lineThrough==='focus1'||scene.lineThrough==='focus2')origin=fs.find(p=>p.name===(scene.lineThrough==='focus1'?'F₁':'F₂'))||fs.find(p=>p.name==='F')||origin;
    else if(scene.lineThrough==='vertex')origin=fs.find(p=>p.name==='V')||origin;
    const theta=Number.isFinite(scene.theta)?scene.theta:42,theta2=Number.isFinite(scene.theta2)?scene.theta2:116;
    const fixedOrigin=origin,originAt=(angle=theta)=>scene.orthogonalChord&&root.DongOrthogonalChord?root.DongOrthogonalChord.origin(scene,scene,angle):fixedOrigin;
    origin=originAt(theta);
    const secant=(angle,names)=>{const rad=angle*Math.PI/180;construct.intersect({type:'line',o:originAt(angle),d:{x:Math.cos(rad),y:Math.sin(rad)}},{type:'conic',q:curve.q}).slice(0,2).forEach((p,i)=>{if(!fs.some(f=>f.name===names[i]))add(names[i],p.x,p.y);});};
    if(scene.showDynamic!==false&&(scene.showDynamic===true||scene.dynamicLine===true))secant(theta,scene.dynamicIntersectionLabels||['A','B']);
    if(scene.pairedChord)secant(theta2,scene.pairedChord.labels||['C','D']);
    if(finite(scene.fixedPoint))add(scene.fixedPoint.name||'T',scene.fixedPoint.x,scene.fixedPoint.y);
    const engine=construct.createEngine({model:()=>scene,features:()=>fs,coeffs:()=>curve.q,origin:originAt,angle:()=>theta,angle2:()=>theta2,conicPoint:curve.pointAt,conicProject:curve.project});
    return {curve,features:fs,origin,engine};
  }
  function prepare(scene,question,parts=[]){
    if(!scene)return scene;
    // Absence of a moving line is intentional. Never manufacture A/B by default.
    scene.showDynamic=scene.showDynamic??scene.dynamicLine??false;
    const objects=[...(scene.objects||[]),...(scene.lines||[])],s=plain(question);
    const externalContacts=objects.filter(n=>n.op==='ellipse_tangent_point');
    const needsSecant=/动直线|直线[^。；]{0,80}交(?:于|椭圆|曲线)|弦(?:AB|PQ|BC)/.test(s)||objects.some(n=>(n.refs||[]).some(r=>r==='$dynamic'||r==='$dynamic2'));
    if(externalContacts.length>=2&&/切线|相切/.test(s)&&!needsSecant)scene.showDynamic=false;
    scene.dynamicLine=scene.showDynamic!==false;
    const questionText=String(question);
    let first=-1;
    // Share the actual heading parser with the solver. Function arguments and
    // references such as f(1) or 在（1）的条件下 are not section boundaries.
    if(root.DongQuestionParts?.headings){
      try{first=root.DongQuestionParts.headings(questionText)[0]?.index??-1;}catch{first=-1;}
    }else first=questionText.search(/[（(]\s*\d{1,2}\s*[）)]/);
    const global=new Set(declared(first<0?question:questionText.slice(0,first)));
    const partNames=new Map(parts.map(p=>[Number(p.index),new Set(declared(p.body||p.question||''))]));
    const nodes=[...(scene.objects||[]),...(scene.lines||[]),...(scene.polygons||[])];
    scene.pointParts||={};
    for(const node of nodes){
      if(node.part!=null||node.parts?.length||global.has(canonical(node.label)))continue;
      const ids=[...partNames].filter(([,names])=>names.has(canonical(node.label))).map(([i])=>i);
      if(ids.length)node.parts=ids;
    }
    const byId=new Map(nodes.filter(n=>n.id).map(n=>[n.id,n]));
    const scopes=n=>n.part!=null?[Number(n.part)]:n.parts||null;
    // An inferred parent is shared by every dependent part. Explicit user scope wins.
    for(let pass=0;pass<=nodes.length;pass++){
      let changed=false;
      for(const node of nodes){
        const required=scopes(node);if(!required?.length)continue;
        for(const ref of node.refs||[]){
          if(ref.startsWith('feature:')){
            const name=ref.slice(8);if(global.has(canonical(name)))continue;
            const before=scene.pointParts[name]||[],after=[...new Set([...before,...required])];
            if(after.length!==before.length){scene.pointParts[name]=after;changed=true;}
          }else{
            const parent=byId.get(ref);if(!parent||parent.part!=null||global.has(canonical(parent.label)))continue;
            const before=parent.parts||[],after=[...new Set([...before,...required])];
            if(after.length!==before.length){parent.parts=after;changed=true;}
          }
        }
      }
      if(!changed)break;
    }
    for(const name of Object.keys(scene.points||{})){
      if(global.has(canonical(name)))continue;
      const ids=[...partNames].filter(([,names])=>names.has(canonical(name))).map(([i])=>i);
      if(ids.length)scene.pointParts[name]=[...new Set([...(scene.pointParts[name]||[]),...ids])];
    }
    return scene;
  }
  function inspect(scene,question,parts=[],construct){
    const answerText=parts.map(p=>[p.answer,...(p.steps||[])].filter(s=>typeof s==='string').join('。')).join('。');
    const expected=declared(question),report={expected,missing:[],answerMissing:[],missingLines:[],answerMissingLines:[],unavailable:[],missingPolygons:[],invalid:[],checks:[],note:'生成时当前位置的数值核对，不是一般性证明；拖动后需重新核对。'};
    if(!scene){report.missing=expected;report.answerMissing=declared(answerText).filter(n=>!expected.includes(n));return report;}
    const h=Number(scene.h)||0,k=Number(scene.k)||0,labels=new Set(Object.keys(scene.points||{}).map(canonical));
    for(const n of ['O',...(scene.type==='parabola'?['F','V']:scene.type==='circle'?[]:['F1','F2','A1','A2'])])labels.add(n);
    for(const n of scene.objects||[])if(n.kind==='point'||pointOps.has(n.op))labels.add(canonical(n.label));
    if(scene.showDynamic!==false&&(scene.showDynamic===true||scene.dynamicLine===true))for(const n of scene.dynamicIntersectionLabels||['A','B'])labels.add(canonical(n));
    if(scene.pairedChord)for(const n of scene.pairedChord.labels||[])labels.add(canonical(n));
    if(scene.fixedPoint)labels.add(canonical(scene.fixedPoint.name||'T'));
    report.missing=expected.filter(n=>!labels.has(n));
    report.answerMissing=declared(answerText).filter(n=>!labels.has(n)&&!expected.includes(n));
    const all=[...(scene.objects||[]),...(scene.lines||[])],qs=plain(question);
    const endpoint='[A-Z](?:[0-9₀₁₂₃₄₅₆₇₈₉]+)?[′]?',lineNames=[...qs.matchAll(new RegExp('直线('+endpoint+endpoint+'|[a-zA-Z](?:[0-9₀₁₂₃₄₅₆₇₈₉]+)?[′]?)(?![a-zA-Z0-9₀₁₂₃₄₅₆₇₈₉])','g'))].filter(m=>!(/^[xy]$/.test(m[1])&&/^[=+*/^\-轴]/.test(qs.slice(m.index+m[0].length)))).map(m=>canonical(m[1]));
    const present=new Set(all.filter(n=>['line','slope','vertical','through_points'].includes(n.kind)||['line','segment','ray','tangent','normal','parallel','perpendicular','line_angle','angle_bisector','perp_bisector'].includes(n.op)).flatMap(n=>[n.label,...(Array.isArray(n.aliases)?n.aliases.slice(0,12):[])].map(label=>canonical(label).replace(/^(直线|线段|连接)/,''))));
    if(scene.showDynamic===true){
      const chords=[[scene.dynamicLineLabel||'l',scene.dynamicIntersectionLabels||['A','B']]];
      if(scene.pairedChord)chords.push([scene.pairedChord.lineLabel||'l′',scene.pairedChord.labels||['C','D']]);
      for(const [label,pair] of chords){present.add(canonical(label));present.add(canonical(pair.join('')));present.add(canonical([...pair].reverse().join('')));}
    }
    for(const n of all)if(n.kind==='through_points'){present.add(canonical(n.a+n.b));present.add(canonical(n.b+n.a));}
    report.missingLines=[...new Set(lineNames)].filter(n=>!present.has(n));
    const contacts=new Map(all.filter(n=>n.op==='ellipse_tangent_point').map(n=>[n.id,n]));
    const tangents=all.filter(n=>n.op==='tangent'||n.role==='tangent'||n.op==='line'&&n.refs?.some(ref=>contacts.has(ref)&&n.refs.includes(contacts.get(ref).refs?.[0])));
    const tangentPoints=new Set(tangents.map(n=>n.point||((n.refs?.[0]||'').startsWith('feature:')?n.refs[0].slice(8):all.find(p=>p.id===n.refs?.[0])?.label)).filter(Boolean).map(canonical));
    const answerPlain=plain(answerText),pointToken='([A-Z](?:[0-9₀₁₂₃₄₅₆₇₈₉]+)?[′]?)',answerTargets=new Set();
    for(const m of answerPlain.matchAll(new RegExp('(?:在)?(?:点)?'+pointToken+'(?:点)?处(?:的)?切线','g')))answerTargets.add(canonical(m[1]));
    for(const m of answerPlain.matchAll(new RegExp('(?:在)?(?:点)?'+pointToken+'(?:点)?[、,，和与](?:点)?'+pointToken+'(?:两点|点)?(?:处)?(?:的)?切线','g'))){answerTargets.add(canonical(m[1]));answerTargets.add(canonical(m[2]));}
    report.answerMissingLines=[...answerTargets].filter(n=>!tangentPoints.has(n)).map(n=>n+' 点切线');
    if(/(?:两条|两点|两切线|[A-Z][、,，和与][A-Z][^。；]{0,15})(?:[^。；]{0,20})切线|相切的两条直线/.test(qs)&&tangents.length<2)report.missingLines.push('两条切线（当前仅找到 '+tangents.length+' 条）');
    if(!construct)return report;
    try{
      const current=frame(scene,construct);if(!current)return report;
      const {engine}=current;
      const locate=name=>{
        const object=all.find(n=>canonical(n.label)===canonical(name)&&(n.kind==='point'||pointOps.has(n.op)));
        return object?object.id?engine.resolve(object.id):object:current.features.find(p=>canonical(p.name)===canonical(name));
      };
      report.unavailable=[...new Set([...expected,...declared(answerText)])].filter(n=>labels.has(n)&&!finite(locate(n)));
      report.missingPolygons=(scene.polygons||[]).filter(n=>n.visible!==false&&(n.labels||[]).some(name=>!finite(locate(name)))).map(n=>n.label||n.id);
      for(const node of [...(scene.lines||[]),...(scene.objects||[])]){
        if(!node.id)continue;
        const value=engine.resolve(node.id);
        if(!value||value.type==='point'&&!finite(value)){report.invalid.push(node.label||node.id);continue;}
        if(node.op==='tangent'){
          const point=engine.resolve(node.refs[0]),conic=engine.resolve(node.refs[1]);
          if(!finite(point)||!conic?.q)continue;
          const q=conic.q,{x,y}=point,residual=q.A*x*x+q.B*x*y+q.C*y*y+q.D*x+q.E*y+q.F,scale=1+Math.abs(q.A*x*x)+Math.abs(q.B*x*y)+Math.abs(q.C*y*y)+Math.abs(q.D*x)+Math.abs(q.E*y)+Math.abs(q.F);
          const gx=2*q.A*x+q.B*y+q.D,gy=q.B*x+2*q.C*y+q.E,den=Math.hypot(gx,gy)*Math.hypot(value.d?.x||0,value.d?.y||0),dot=den?Math.abs(gx*value.d.x+gy*value.d.y)/den:Infinity;
          report.checks.push({label:node.label||node.id,kind:'tangent',passed:Math.abs(residual)/scale<1e-7&&dot<1e-7,part:node.part,parts:node.parts,detail:'切点在曲线上，切线方向与梯度垂直（当前位置）'});
        }
        if(node.op==='midpoint'){
          const a=engine.resolve(node.refs[0]),b=engine.resolve(node.refs[1]);
          if(finite(a)&&finite(b))report.checks.push({label:node.label||node.id,kind:'midpoint',passed:Math.hypot(value.x-(a.x+b.x)/2,value.y-(a.y+b.y)/2)<1e-7*(1+Math.hypot(a.x,a.y,b.x,b.y)),part:node.part,parts:node.parts,detail:'与两端点坐标平均值一致（当前位置）'});
        }
        if(node.op==='perp_bisector'&&value.type==='line'){
          const [a,b]=node.refs.map(ref=>engine.resolve(ref));
          if(finite(a)&&finite(b)&&finite(value.d)&&finite(value.o)){
            const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),direction=Math.hypot(value.d.x,value.d.y);
            const mx=a.x+dx/2,my=a.y+dy/2;
            const offset=Math.abs((mx-value.o.x)*value.d.y-(my-value.o.y)*value.d.x)/direction;
            const cosine=Math.abs(dx*value.d.x+dy*value.d.y)/(direction*length);
            report.checks.push({label:node.label||node.id,kind:node.op,part:node.part,parts:node.parts,
              passed:cosine<1e-7&&offset<1e-7*(1+length),detail:'直线经过线段中点，且与线段垂直（当前位置）'});
          }
        }
        if(node.op==='circle_center'){
          const circle=engine.resolve(node.refs[0]);
          // Compare to the defining centre or to the stationary point of the
          // circle equation, independently of the exported point coordinates.
          const q=circle?.q;
          const passed=value.type==='point'&&(circle?.type==='circle'?
            Math.hypot(value.x-circle.x,value.y-circle.y)<1e-7*(1+circle.r):
            !!q&&q.A!==0&&q.A===q.C&&q.B===0&&Math.hypot(value.x+q.D/(2*q.A),value.y+q.E/(2*q.A))<1e-7*(1+Math.hypot(value.x,value.y)));
          report.checks.push({label:node.label||node.id,kind:node.op,part:node.part,parts:node.parts,
            passed,detail:'标记点与所引用圆的圆心一致（当前位置）'});
        }
        if(node.op==='circumcircle'&&value.type==='circle'){
          const vertices=node.refs.map(ref=>engine.resolve(ref));
          if(vertices.every(finite)){
            const passed=Number.isFinite(value.r)&&value.r>0&&vertices.every(p=>
              Math.abs(Math.hypot(p.x-value.x,p.y-value.y)-value.r)<1e-7*(1+value.r));
            report.checks.push({label:node.label||node.id,kind:node.op,part:node.part,parts:node.parts,
              passed,detail:'三个顶点到圆心的距离均等于半径（当前位置）'});
          }
        }
        if(node.op==='reflect_axis'||node.op==='reflect_center'){
          const source=engine.resolve(node.refs[0]),center=node.op==='reflect_center'?engine.resolve(node.refs[1]):null,axisValue=Number(node.axisValue)||0;
          if(finite(source)&&(node.op!=='reflect_center'||finite(center))){
            const expected=node.op==='reflect_center'?{x:2*center.x-source.x,y:2*center.y-source.y}:node.axis==='y'?{x:2*axisValue-source.x,y:source.y}:{x:source.x,y:2*axisValue-source.y};
            report.checks.push({label:node.label||node.id,kind:node.op,passed:Math.hypot(value.x-expected.x,value.y-expected.y)<1e-7*(1+Math.hypot(expected.x,expected.y)),part:node.part,parts:node.parts,detail:'对称点与指定轴或中心的坐标关系一致（当前位置）'});
          }
        }
        if(node.op==='intersection'&&node.refs?.length===2){
          const inputs=node.refs.map(ref=>engine.resolve(ref));
          if(value.type==='point'&&inputs.every(line=>line?.type==='line'&&finite(line.o)&&finite(line.d))){
            const passed=inputs.every(line=>Math.abs((value.x-line.o.x)*line.d.y-(value.y-line.o.y)*line.d.x)/Math.hypot(line.d.x,line.d.y)<1e-7*(1+Math.hypot(value.x,value.y,line.o.x,line.o.y)));
            report.checks.push({label:node.label||node.id,kind:'intersection',passed,part:node.part,parts:node.parts,detail:'交点同时位于所指定的两条直线上（当前位置）'});
          }
        }
        if(node.op==='foot'){
          const source=engine.resolve(node.refs[0]),line=engine.resolve(node.refs[1]),d=line?.d;
          if(finite(source)&&finite(line?.o)&&finite(d)){
            const length=Math.hypot(d.x,d.y),scale=1+Math.hypot(source.x,source.y,value.x,value.y,line.o.x,line.o.y);
            const incidence=Math.abs((value.x-line.o.x)*d.y-(value.y-line.o.y)*d.x)/length;
            const orthogonal=Math.abs((source.x-value.x)*d.x+(source.y-value.y)*d.y)/length;
            report.checks.push({label:node.label||node.id,kind:'foot',passed:incidence<1e-7*scale&&orthogonal<1e-7*scale,part:node.part,parts:node.parts,detail:'垂足在目标直线上，投影连线与目标直线垂直（当前位置）'});
          }
        }
        if(node.op==='inverse'){
          const center=engine.resolve(node.refs[0]),source=engine.resolve(node.refs[1]);
          if(finite(source)&&finite(center)){
            const ux=source.x-center.x,uy=source.y-center.y,vx=value.x-center.x,vy=value.y-center.y;
            const product=Math.hypot(ux,uy)*Math.hypot(vx,vy),cross=ux*vy-uy*vx,dot=ux*vx+uy*vy;
            report.checks.push({label:node.label||node.id,kind:'inverse',passed:dot>0&&Math.abs(cross)<1e-7*(1+product)&&Math.abs(product-node.power)<1e-7*(1+node.power),part:node.part,parts:node.parts,detail:'反演点位于同一射线上，两个距离的积等于指定正数（当前位置）'});
          }
        }
      }
    }catch{report.invalid.push('部分构造无法核对');}
    report.invalid=[...new Set(report.invalid)];
    return report;
  }
  root.DongSceneAudit={canonical,declared,visible,prepare,inspect,frame};
})(typeof window==='object'?window:globalThis);
