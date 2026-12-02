/* 董解析原生动态构造。纯本地几何计算，无第三方加载或远程调用。 */
(() => {
  'use strict';
  const EPS=1e-9,finitePoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y}),add=(a,b)=>({x:a.x+b.x,y:a.y+b.y});
  const mul=(p,t)=>({x:p.x*t,y:p.y*t}),dot=(a,b)=>a.x*b.x+a.y*b.y,cross=(a,b)=>a.x*b.y-a.y*b.x;
  const norm=p=>Math.hypot(p.x,p.y),distance=(a,b)=>norm(sub(a,b));
  const validLine=s=>s?.type==='line'&&finitePoint(s.o)&&finitePoint(s.d)&&norm(s.d)>EPS;
  const validCircle=s=>s?.type==='circle'&&finitePoint(s)&&Number.isFinite(s.r)&&s.r>EPS;
  function circleCenter(shape){
    if(validCircle(shape))return {type:'point',x:shape.x,y:shape.y};
    const q=shape?.q;
    if(shape?.type!=='conic'||!['circle','ellipse'].includes(shape.conicType)||!q||
      ![q.A,q.B,q.C,q.D,q.E,q.F].every(Number.isFinite)||q.A===0||q.A!==q.C||q.B!==0)return null;
    const x=-q.D/(2*q.A)||0,y=-q.E/(2*q.A)||0;
    const constant=q.F/q.A,r2=x*x+y*y-constant;
    const uncertainty=8*Number.EPSILON*(x*x+y*y+Math.abs(constant));
    if(r2>uncertainty)return Math.sqrt(r2)>EPS?{type:'point',x,y}:null;
    if(r2 < -uncertainty)return null;
    // A point from the defining parameterization preserves a small radius
    // even when h²+k²-r² has rounded to h²+k² after a large translation.
    const edge=shape.pointAt?.(0);
    const radius=edge?Math.hypot(edge.x-x,edge.y-y):Math.sqrt(r2);
    return Number.isFinite(radius)&&radius>EPS?{type:'point',x,y}:null;
  }
  const within=(line,t)=>!line.segment&&!line.ray||t>=-EPS&&(!line.segment||t<=1+EPS);
  const linkedCurveLine=object=>['tangent','normal'].includes(object?.role)&&Array.isArray(object.refs)&&object.refs.length===2;
  function angleMeasure(a,vertex,c){
    if(![a,vertex,c].every(finitePoint))return null;
    const u=sub(a,vertex),v=sub(c,vertex),left=norm(u),right=norm(v);
    if(left<=EPS||right<=EPS)return null;
    const from=mul(u,1/left),to=mul(v,1/right);
    const sine=cross(from,to),cosine=dot(from,to);
    const sweep=Math.atan2(sine,cosine);
    return {type:'measure',measurement:'angle',x:vertex.x,y:vertex.y,
      value:Math.abs(sweep)*180/Math.PI,from,to,sweep,left,right,
      sine:Math.abs(sine),cosine,isRight:Math.abs(cosine)<1e-8};
  }
  function angleValue(shape){
    if(shape.isRight)return '90°（直角）';
    const rounded=Number(shape.value.toFixed(2));
    return (Math.abs(rounded-shape.value)>1e-8?'约 ':'')+rounded+'°';
  }
  function angleBisector(a,vertex,c){
    const angle=angleMeasure(a,vertex,c);
    if(!angle)return null;
    // Half the signed turn stays well-conditioned even for opposite rays.
    const half=angle.sweep/2,cos=Math.cos(half),sin=Math.sin(half),u=angle.from;
    return {type:'line',o:{x:vertex.x,y:vertex.y},
      d:{x:u.x*cos-u.y*sin,y:u.x*sin+u.y*cos},halfAngle:angle.value/2};
  }
  function curveCoefficients(shape){return validCircle(shape)?{A:1,B:0,C:1,D:-2*shape.x,E:-2*shape.y,F:shape.x*shape.x+shape.y*shape.y-shape.r*shape.r}:shape?.type==='conic'?shape.q:null;}
  function curveLine(point,shape,normal=false){
    const q=curveCoefficients(shape);if(!finitePoint(point)||!q)return null;
    const x=point.x,y=point.y,gx=2*q.A*x+q.B*y+q.D,gy=q.B*x+2*q.C*y+q.E,gradient=Math.hypot(gx,gy);
    const terms=[q.A*x*x,q.B*x*y,q.C*y*y,q.D*x,q.E*y,q.F],residual=terms.reduce((a,b)=>a+b,0);
    const roundoff=32*Number.EPSILON*terms.reduce((sum,v)=>sum+Math.abs(v),0);
    if(gradient<=EPS||Math.abs(residual)>1e-7*gradient+roundoff)return null;
    return {type:'line',o:point,d:normal?{x:gx,y:gy}:{x:gy,y:-gx}};
  }
  // Added conics use their own parameters for both rendering and dependencies.
  function conicShape(obj){
    const h=Number(obj.h||0),k=Number(obj.k||0),vertical=obj.orientation==='vertical',kind=obj.conicType||obj.type;
    let A=0,C=0,D=0,E=0,F=0;
    const a=Number(obj.a),b=Number(obj.b),p=Number(obj.p),direction=obj.direction===-1?-1:1;
    if(['ellipse','hyperbola'].includes(kind)){
      if(!(a>0&&b>0))return null;
      const major=1/(a*a),minor=(kind==='ellipse'?1:-1)/(b*b);
      A=vertical?minor:major;C=vertical?major:minor;D=-2*h*A;E=-2*k*C;F=A*h*h+C*k*k-1;
    }else if(kind==='parabola'){
      if(!(p>0))return null;const coefficient=4*p*direction;
      if(vertical){A=1;D=-2*h;E=-coefficient;F=h*h+coefficient*k;}
      else{C=1;D=-coefficient;E=-2*k;F=k*k+coefficient*h;}
    }else return null;
    const pointAt=(t,branch=1)=>{
      if(kind==='ellipse')return{x:h+(vertical?b:a)*Math.cos(t),y:k+(vertical?a:b)*Math.sin(t)};
      if(kind==='hyperbola')return vertical?{x:h+b*Math.sinh(t),y:k+branch*a*Math.cosh(t)}:{x:h+branch*a*Math.cosh(t),y:k+b*Math.sinh(t)};
      const major=direction*t*t/(4*p);return vertical?{x:h+t,y:k+major}:{x:h+major,y:k+t};
    };
    const project=point=>{
      const x=point.x-h,y=point.y-k;
      if(kind==='ellipse')return{t:Math.atan2(y/(vertical?a:b),x/(vertical?b:a))};
      if(kind==='hyperbola')return{t:Math.asinh((vertical?x:y)/b),branch:(vertical?y:x)<0?-1:1};
      return{t:vertical?x:y};
    };
    return {type:'conic',conicType:kind,q:{A,B:0,C,D,E,F},pointAt,project};
  }
  function quadratic(a,b,c){
    const scale=Math.max(Math.abs(a),Math.abs(b),Math.abs(c),1);a/=scale;b/=scale;c/=scale;
    if(Math.abs(a)<1e-12)return Math.abs(b)<1e-12?[]:[-c/b];
    const d=b*b-4*a*c;if(d<-1e-11)return [];
    if(Math.abs(d)<1e-11)return [-b/(2*a)];
    return [(-b-Math.sqrt(d))/(2*a),(-b+Math.sqrt(d))/(2*a)].sort((x,y)=>x-y);
  }
  function intersect(a,b){
    if(!a||!b)return [];
    if(a.type!=='line'&&b.type==='line')return intersect(b,a);
    if(validLine(a)&&validLine(b)){
      const determinant=cross(a.d,b.d);if(Math.abs(determinant)<EPS*norm(a.d)*norm(b.d))return [];
      const delta=sub(b.o,a.o),t=cross(delta,b.d)/determinant,u=cross(delta,a.d)/determinant;
      return within(a,t)&&within(b,u)?[add(a.o,mul(a.d,t))]:[];
    }
    if(validLine(a)&&(validCircle(b)||b.type==='conic')){
      let q=b.q;
      if(b.type==='circle')q={A:1,B:0,C:1,D:-2*b.x,E:-2*b.y,F:b.x*b.x+b.y*b.y-b.r*b.r};
      const {x,y}=a.o,dx=a.d.x,dy=a.d.y;
      const aa=q.A*dx*dx+q.B*dx*dy+q.C*dy*dy;
      const bb=2*q.A*x*dx+q.B*(x*dy+y*dx)+2*q.C*y*dy+q.D*dx+q.E*dy;
      const cc=q.A*x*x+q.B*x*y+q.C*y*y+q.D*x+q.E*y+q.F;
      return quadratic(aa,bb,cc).filter(t=>within(a,t)).map(t=>add(a.o,mul(a.d,t)));
    }
    if(validCircle(a)&&validCircle(b)){
      const delta=sub(b,a),d=norm(delta);if(d<EPS||d>a.r+b.r+EPS||d<Math.abs(a.r-b.r)-EPS)return [];
      const t=(a.r*a.r-b.r*b.r+d*d)/(2*d),base=add(a,mul(delta,t/d)),h2=a.r*a.r-t*t;
      if(h2<-EPS)return [];if(h2<EPS)return [base];
      const offset=mul({x:-delta.y,y:delta.x},Math.sqrt(h2)/d);return [sub(base,offset),add(base,offset)];
    }
    return [];
  }
  function createEngine(api){
    const objects=()=>[...(api.model()?.lines||[]),...(api.model()?.objects||[])];
    function ensureIds(){let seq=0;const used=new Set(objects().map(o=>o.id).filter(Boolean));for(const obj of objects())if(!obj.id){let id;do{id='native-'+(++seq);}while(used.has(id));obj.id=id;used.add(id);}}
    const getObject=id=>objects().find(o=>o.id===id);
    const part=()=>api.part?api.part():api.model()?.activePart;
    const driver=object=>window.DongMotionDomain?.driver(object,part())||object;
    const pointValue=p=>finitePoint(p)?{type:'point',x:p.x,y:p.y}:null;
    function namedPointRef(name,{displayed=false}={}){
      const model=api.model(),active=part();
      const inPart=item=>window.DongSceneAudit?.visible({...item,visible:true},active)??true;
      const points=objects().filter(item=>item.label===name&&pointObject(item)&&inPart(item));
      if(points.length){
        const [point]=points;
        if(points.length!==1||displayed&&(api.visible?!api.visible(point):point.visible===false))return null;
        return point.id;
      }
      const feature=api.features().find(item=>item.name===name);
      if(!feature)return null;
      const dynamic=feature.nativeDynamic&&name!==model?.fixedPoint?.name;
      const scope=feature.nativeFixed?model.fixedPoint:dynamic?{part:model?.dynamicLinePart,parts:model?.dynamicLineParts}:{parts:model?.pointParts?.[name]};
      if(!inPart(scope)||feature.nativeSecondary&&!inPart(model.pairedChord)||
        displayed&&(api.featureVisible?!api.featureVisible(feature):scope?.visible===false||dynamic&&(model.showDynamic===false||model.showConic===false)))return null;
      return 'feature:'+name;
    }
    function resolveNamedPoint(name,options){
      const ref=namedPointRef(name,options);
      return ref?resolve(ref):null;
    }
    function resolve(id,seen=new Set(),cache=new Map()){
      if(cache.has(id))return cache.get(id);if(seen.has(id)||seen.size>80)return null;seen.add(id);
      let result=null;
      try{
        const override=window.DongMotion?.overridden(api.model(),id,null);
        if(override){cache.set(id,override);return override;}
        if(id==='$conic')result=api.model()?.isFreeBoard?null:{type:'conic',conicType:api.model()?.type,q:api.coeffs(),pointAt:api.conicPoint,project:api.conicProject};
        else if(id==='$dynamic'){const angle=api.angle(),t=angle*Math.PI/180;result={type:'line',o:api.origin(angle),d:{x:Math.cos(t),y:Math.sin(t)}};}
        else if(id==='$dynamic2'&&api.angle2){const angle=api.angle2(),t=angle*Math.PI/180;result={type:'line',o:api.origin(angle),d:{x:Math.cos(t),y:Math.sin(t)}};}
        else if(String(id).startsWith('feature:'))result=pointValue(api.features().find(p=>p.name===id.slice(8)));
        else{
          const obj=getObject(id);if(!obj)return null;
          const refs=(obj.refs||[]).map(ref=>resolve(ref,seen,cache));
          if(linkedCurveLine(obj))result=curveLine(refs[0],refs[1],obj.role==='normal');
          else if(obj.kind==='point')result=pointValue(obj);
          else if(obj.kind==='circle')result={type:'circle',x:obj.h,y:obj.k,r:obj.r};
          else if(obj.kind==='conic')result=conicShape(obj);
          else if(['line','slope','vertical'].includes(obj.kind))result=obj.m!=null?{type:'line',o:{x:0,y:+(obj.b||0)},d:{x:1,y:+obj.m}}:{type:'line',o:{x:+obj.x,y:0},d:{x:0,y:1}};
          else if(obj.kind==='through_points'){
            const first=namedPointRef(obj.a),second=namedPointRef(obj.b);
            const a=first&&resolve(first,seen,cache),b=second&&resolve(second,seen,cache);
            if(a?.type==='point'&&b?.type==='point')result={type:'line',o:a,d:sub(b,a),segment:!obj.infinite};
          }
          else if(obj.kind==='construction'){
            const [a,b]=refs;
            if(['line','segment','ray','vector'].includes(obj.op)&&a?.type==='point'&&b?.type==='point'){
              const d=sub(b,a);
              if(norm(d)>EPS)result={type:'line',o:a,d,segment:obj.op==='segment'||obj.op==='vector',ray:obj.op==='ray',vector:obj.op==='vector'};
            }
            if(obj.op==='line_angle'&&a?.type==='point'&&Number.isFinite(obj.angle)){const angle=obj.angle*Math.PI/180;result={type:'line',o:a,d:{x:Math.cos(angle),y:Math.sin(angle)}};}
            if(obj.op==='circle'&&a?.type==='point'&&b?.type==='point')result={type:'circle',x:a.x,y:a.y,r:distance(a,b)};
            if(obj.op==='circle_center'&&refs.length===1)result=circleCenter(a);
            if(obj.op==='midpoint'&&a?.type==='point'&&b?.type==='point')result=pointValue(mul(add(a,b),.5));
            if(obj.op==='perp_bisector'&&a?.type==='point'&&b?.type==='point'){const d=sub(b,a);if(norm(d)>EPS)result={type:'line',o:mul(add(a,b),.5),d:{x:-d.y,y:d.x}};}
            if(obj.op==='circumcircle'&&a?.type==='point'&&b?.type==='point'&&refs[2]?.type==='point'){
              const u=sub(b,a),v=sub(refs[2],a),det=2*cross(u,v),scale=norm(u)*norm(v);
              if(scale>EPS*EPS&&Math.abs(det)>2e-10*scale){const uu=dot(u,u),vv=dot(v,v),offset={x:(uu*v.y-vv*u.y)/det,y:(u.x*vv-v.x*uu)/det},center=add(a,offset);result={type:'circle',...center,r:norm(offset)};}
            }
            if(obj.op==='inverse'&&a?.type==='point'&&b?.type==='point'&&Number.isFinite(obj.power)&&obj.power>0){
              const delta=sub(b,a),d2=dot(delta,delta);
              if(d2>EPS*EPS)result=pointValue(add(a,mul(delta,obj.power/d2)));
            }
            if(obj.op==='reflect_axis'&&a?.type==='point'){const value=Number(obj.axisValue)||0;result=pointValue(obj.axis==='y'?{x:2*value-a.x,y:a.y}:{x:a.x,y:2*value-a.y});}
            if(obj.op==='reflect_center'&&a?.type==='point'&&b?.type==='point')result=pointValue({x:2*b.x-a.x,y:2*b.y-a.y});
            if(['parallel','perpendicular'].includes(obj.op)&&a?.type==='point'&&validLine(b))result={type:'line',o:a,d:obj.op==='parallel'?b.d:{x:-b.d.y,y:b.d.x}};
            if(obj.op==='foot'&&a?.type==='point'&&validLine(b))result=pointValue(add(b.o,mul(b.d,dot(sub(a,b.o),b.d)/dot(b.d,b.d))));
            if(['tangent','normal'].includes(obj.op)&&a?.type==='point')result=curveLine(a,b,obj.op==='normal');
            if(obj.op==='ellipse_tangent_point'&&a?.type==='point')result=pointValue(window.DongTangentSolver?.contactsFromQuadratic(curveCoefficients(b),a)?.points[obj.branch||0]);
            if(obj.op==='orthogonal_chord_circle')result=window.DongOrthogonalChord?.circle(curveCoefficients(a))||null;
            if(obj.op==='intersection'&&(!obj.angleSide||a?.halfAngle>1e-8&&a.halfAngle<90-1e-8))result=pointValue(intersect(a,b)[obj.branch||0]);
            if(obj.op==='second_intersection'&&a?.type==='point'&&validLine(b)){
              const hits=intersect(b,refs[2]),tolerance=1e-7*(1+Math.hypot(a.x,a.y));
              if(hits.some(p=>distance(p,a)<=tolerance))result=pointValue(hits.find(p=>distance(p,a)>tolerance));
            }
            if(obj.op==='angle_measure'&&refs.length===3&&refs.every(ref=>ref?.type==='point'))result=angleMeasure(a,b,refs[2]);
            if(obj.op==='angle_bisector'&&refs.length===3&&refs.every(ref=>ref?.type==='point'))result=angleBisector(a,b,refs[2]);
            if(obj.op==='distance'&&a?.type==='point'&&b?.type==='point')result={type:'measure',...mul(add(a,b),.5),value:distance(a,b)};
            if(obj.op==='point_on'&&a){
              const spec=driver(obj);
              if(spec.mode==='plane')result=pointValue(spec);
              else if(validLine(a))result=pointValue(add(a.o,mul(a.d,spec.t)));
              else if(validCircle(a))result=pointValue({x:a.x+a.r*Math.cos(spec.t),y:a.y+a.r*Math.sin(spec.t)});
              else if(a.type==='conic')result=pointValue(a.pointAt?.(spec.t,spec.branch||1));
              if(window.DongMotionDomain&&!window.DongMotionDomain.accepts(spec,result,spec))result=null;
            }
          }
        }
        if(result?.type==='line'&&!validLine(result)||result?.type==='circle'&&!validCircle(result))result=null;
      }finally{seen.delete(id);}
      cache.set(id,result);return result;
    }
    function project(id,p){
      const shape=resolve(id);if(!shape)return null;
      if(validLine(shape)){let t=dot(sub(p,shape.o),shape.d)/dot(shape.d,shape.d);if(shape.segment)t=Math.max(0,Math.min(1,t));else if(shape.ray)t=Math.max(0,t);return {t};}
      if(validCircle(shape))return {t:Math.atan2(p.y-shape.y,p.x-shape.x)};
      if(shape.type==='conic')return shape.project?.(p)||null;
      return null;
    }
    function freePoint(id){
      if(window.DongMotion&&!window.DongMotion.editable(api.model(),id))return null;
      if(String(id).startsWith('feature:')){const name=id.slice(8),model=api.model();if(model.points?.[name]&&!model.pointBindings?.[name])return {get:()=>({x:model.points[name][0],y:model.points[name][1]}),set:p=>model.points[name]=[p.x,p.y]};return null;}
      const obj=getObject(id);return obj?.kind==='point'?{get:()=>({x:obj.x,y:obj.y}),set:p=>Object.assign(obj,p)}:null;
    }
    function descendants(id){const result=new Set([id]);let changed=true;while(changed){changed=false;for(const o of objects())if(!result.has(o.id)&&(o.refs||[]).some(ref=>result.has(ref))){result.add(o.id);changed=true;}}return result;}
    function pointOn(id,parameter){const shape=resolve(id);if(!shape)return null;if(validLine(shape))return add(shape.o,mul(shape.d,parameter.t));if(validCircle(shape))return{x:shape.x+shape.r*Math.cos(parameter.t),y:shape.y+shape.r*Math.sin(parameter.t)};return shape.type==='conic'?shape.pointAt?.(parameter.t,parameter.branch||1):null;}
    function moveDriver(id,parameter){
      const obj=getObject(id);if(obj?.op!=='point_on')return false;
      const spec=driver(obj),domain=window.DongMotionDomain;
      let next=parameter,point;
      try{
        if(spec.mode==='plane')point=parameter;
        else{const shape=resolve(obj.refs[0]);if(!shape)return false;next=domain?domain.fit(spec,parameter,{periodic:validCircle(shape)||shape.conicType==='ellipse'||shape.conicType==='circle',hyperbola:shape.conicType==='hyperbola'}):parameter;point=pointOn(obj.refs[0],next);}
        if(!finitePoint(point)||(domain?!domain.accepts(spec,point,next):window.DongMotion&&!window.DongMotion.permittedPoint(spec,point)))return false;
      }catch{return false;}
      const store=domain?domain.storage(obj,api.part?api.part():api.model()?.activePart):obj,fields=spec.mode==='plane'?['x','y']:['t','branch'];
      const changed=fields.some(key=>next[key]!=null&&store[key]!==next[key]);
      for(const key of fields)if(next[key]!=null)store[key]=next[key];
      return changed;
    }
    function dragDriver(id,point){const obj=getObject(id);if(!obj)return false;const spec=driver(obj);return moveDriver(id,spec.mode==='plane'?point:project(obj.refs[0],point));}
    function invalidReason(id){
      if(resolve(id))return '';
      const object=getObject(id);if(!object)return '引用的对象不存在';
      if(object.kind==='function'){
        // Function plots are sampled by the board renderer, not resolve().
        // Validate their actual template instead of sampling a potentially
        // excluded x value (for example x=0 in a logarithm or reciprocal).
        const template=window.DongEquationBuilder?.templates?.function?.find(item=>item.id===object.family);
        if(!template)return '函数类型尚不支持';
        if(!template.fields.every(field=>Number.isFinite(object.params?.[field.key])))return '函数参数缺失或不是有限数值';
        try{template.build(object.params);return '';}catch(error){return '函数参数无效：'+(error.message||'请检查参数');}
      }
      if((object.refs||[]).some(ref=>!resolve(ref)))return '源对象未定义、缺失或构造关系循环';
      if(object.op==='point_on')return '当前位置不满足动点范围，或范围配置无效';
      if(['tangent','normal'].includes(object.op)||linkedCurveLine(object))return '所选点不在曲线上，或曲线在此处退化';
      if(object.op==='ellipse_tangent_point')return '点在曲线内部时无实切线；点在曲线上时两条切线合并为一条';
      if(object.op==='intersection')return object.angleSide?'三角形当前退化，角平分线与对边的交点未定义':'当前无此分支的实交点（可能相离、相切合并或重合）';
      if(object.op==='perp_bisector')return '两端点重合，不能确定垂直平分线';
      if(object.op==='angle_measure')return '角的顶点与某个端点重合，或选取的对象无法确定角度';
      if(object.op==='angle_bisector')return '角的顶点与边上的点须分开，且三个引用都应为点';
      if(object.op==='circumcircle')return '三点重合、共线或接近共线，不能可靠确定圆';
      if(object.op==='circle_center')return '所选对象须为半径大于零的圆';
      return '构造退化或参数无效';
    }
    function renameObject(id,value){
      const object=getObject(id),name=String(value??'').trim();
      if(!object)throw new Error('对象已不存在。');
      if(!name)throw new Error('名称不能为空，已保留原名称。');
      if(name.length>24)throw new Error('名称最多 24 个字符。');
      const old=object.label;if(name===old)return false;
      if(objects().some(o=>o.id!==id&&o.label===name)||(api.features?.()||[]).some(p=>p.name===name))throw new Error('该名称已被使用，请换一个名称。');
      // Only migrate named point references when the old name unambiguously
      // resolves to this point. Curve names must never rewrite point bindings.
      const point=pointObject(object);
      if(point&&old&&objects().filter(o=>o.label===old).length!==1)throw new Error('原名称存在重复，请先核对图稿，避免改错引用。');
      if(point&&old){
        for(const line of objects())if(line.kind==='through_points'){if(line.a===old)line.a=name;if(line.b===old)line.b=name;}
        for(const polygon of api.model()?.polygons||[]){
          if(!Array.isArray(polygon.labels)||!polygon.labels.includes(old))continue;
          const before=polygon.labels.join('');polygon.labels=polygon.labels.map(label=>label===old?name:label);
          for(const prefix of ['△','三角形','四边形','多边形'])if(polygon.label===prefix+before){polygon.label=prefix+polygon.labels.join('');break;}
        }
      }
      object.label=name;return true;
    }
    return {objects,ensureIds,getObject,resolve,namedPointRef,resolveNamedPoint,project,pointOn,driver,moveDriver,dragDriver,freePoint,descendants,intersect,invalidReason,renameObject};
  }

  function attach(api){
    const {state,canvas,ctx,xy}=api,$=id=>document.getElementById(id);
    const engine=createEngine({model:()=>state.model,part:()=>state.activePart,features:api.features,visible:api.visible,coeffs:api.coeffs,origin:api.origin,angle:()=>state.p.theta,angle2:api.angle2,conicPoint:api.conicPoint,conicProject:api.conicProject});
    let tool=null,pending=[],staged=[],selected=null,hover=null,pointer=null,snapPreview=null;
    const titles={circle_center:'圆心',perp_bisector:'垂直平分线',angle_bisector:'角平分线',circumcircle:'三点定圆',point:'点',line:'直线',line_angle:'过点直线',segment:'线段',ray:'射线',circle:'圆',midpoint:'中点',reflect_x:'x 轴对称点',reflect_y:'y 轴对称点',parallel:'平行线',perpendicular:'垂线',intersection:'交点',foot:'垂足',distance:'测距',angle_measure:'角度',tangent:'切线',normal:'法线'};
    const hint=text=>{const target=$('dragHint');if(target.textContent!==text)target.textContent=text;};
    const toolButtons=document.querySelectorAll('[data-construct]');
    const toolState=$('nativeToolState'),toolName=$('nativeToolName'),exitTool=$('finishNativeTool');
    const selectionSummary=$('nativeSelection'),stepBack=$('stepBackNativeTool');
    const marker=$('nativePointLocator'),located=$('locatedPoint'),locatedValue=$('locatedPointValue');
    const recenter=$('recenterLocatedPoint');
    const locationMargin=24;
    let locatedId=null,locationText='';
    const uid=()=>globalThis.crypto?.randomUUID?.()||'obj-'+Date.now()+'-'+Math.random().toString(36).slice(2);
    const fmt=n=>window.DongNumber?.text(n)??Number(n.toFixed(4)).toString();
    const normalizeObjectQuery=value=>String(value).normalize('NFKC').replace(/[′’]/g,"'").replace(/_/g,'').toLowerCase();
    function label(prefix){const used=new Set([...api.features().map(p=>p.name),...engine.objects().map(o=>o.label),...staged.map(o=>o.label)]);let i=1;while(used.has(prefix+i))i++;return prefix+i;}
    function visible(id){if(id==='$conic')return state.model?.showConic!==false;if(id==='$dynamic'||id==='$dynamic2')return api.dynamicLineVisible(id==='$dynamic2');if(id.startsWith('feature:')){const p=api.features().find(p=>p.name===id.slice(8));return p&&(api.featureVisible?api.featureVisible(p):state.model?.showFeatures!==false);}const o=engine.getObject(id);return o&&api.visible(o);}
    function points(){return [...api.features().filter(p=>api.featureVisible?api.featureVisible(p):state.model?.showFeatures!==false).map(p=>({id:'feature:'+p.name,...p})),...engine.objects().filter(o=>api.visible(o)).map(o=>({id:o.id,...engine.resolve(o.id)})).filter(o=>o.type==='point')];}
    function pointAt(screen,threshold=14){
      const candidates=points();
      for(const obj of staged){
        const p=pendingPoint(obj.id);
        if(finitePoint(p))candidates.push({id:obj.id,x:p.x,y:p.y});
      }
      return candidates.map(p=>({...p,d:distance(xy(p.x,p.y),screen)})).filter(p=>p.d<threshold).sort((a,b)=>a.d-b.d)[0];
    }
    function shapeDistance(shape,p){
      if(validLine(shape)){const t=dot(sub(p,shape.o),shape.d)/dot(shape.d,shape.d),clamped=shape.segment?Math.max(0,Math.min(1,t)):shape.ray?Math.max(0,t):t;return distance(p,add(shape.o,mul(shape.d,clamped)));}
      if(validCircle(shape))return Math.abs(distance(p,shape)-shape.r);
      if(shape?.type==='conic'){const q=shape.q,v=q.A*p.x*p.x+q.B*p.x*p.y+q.C*p.y*p.y+q.D*p.x+q.E*p.y+q.F,g=Math.hypot(2*q.A*p.x+q.B*p.y+q.D,q.B*p.x+2*q.C*p.y+q.E);return g>EPS?Math.abs(v)/g:Infinity;}
      return Infinity;
    }
    function shapeAt(screen,exclude=[],accept=()=>true){
      const p=api.world(screen),unit=(state.view.xmax-state.view.xmin)/state.cssW;
      return [...engine.objects().map(o=>o.id),'$dynamic','$dynamic2','$conic'].filter(id=>visible(id)&&!exclude.includes(id)).map(id=>({id,shape:engine.resolve(id)})).filter(o=>accept(o.shape)).map(o=>({...o,d:shapeDistance(o.shape,p)/unit})).filter(o=>o.d<15).sort((a,b)=>a.d-b.d)[0];
    }
    const smartSnap=()=>$('geometrySnap')?.checked!==false;
    function pointSnap(screen){
      const threshold=smartSnap()?18:6,existing=pointAt(screen,threshold);
      if(existing)return{point:existing,ref:existing.id,label:`吸附到点 ${title(existing.id)}`};
      if(!smartSnap())return null;
      const world=api.world(screen),unit=(state.view.xmax-state.view.xmin)/state.cssW;
      const shapes=[...engine.objects().map(obj=>obj.id),'$dynamic','$dynamic2','$conic'].filter(visible)
        .map(id=>({id,shape:engine.resolve(id)})).filter(item=>shapeDistance(item.shape,world)/unit<22)
        .sort((a,b)=>shapeDistance(a.shape,world)-shapeDistance(b.shape,world)).slice(0,12);
      let crossing=null;
      for(let i=0;i<shapes.length;i++)for(let j=i+1;j<shapes.length;j++){
        const left=shapes[i],right=shapes[j];
        intersect(left.shape,right.shape).forEach((point,branch)=>{const d=distance(xy(point.x,point.y),screen);if(d<threshold&&(!crossing||d<crossing.d))crossing={point,d,op:'intersection',refs:[left.id,right.id],branch,label:`吸附交点：${title(left.id)} ∩ ${title(right.id)}`};});
      }
      if(crossing)return crossing;
      let nearest=null;
      for(const item of shapes){const parameter=engine.project(item.id,world),point=parameter&&engine.pointOn(item.id,parameter);if(!finitePoint(point))continue;const d=distance(xy(point.x,point.y),screen);if(d<threshold&&(!nearest||d<nearest.d))nearest={point,d,op:'point_on',refs:[item.id],...parameter,label:`吸附到 ${title(item.id)}（随图形移动）`};}
      return nearest;
    }
    function directionPoint(origin,point){
      const length=distance(origin,point);if(!smartSnap()||length<EPS)return point;
      const angle=Math.atan2(point.y-origin.y,point.x-origin.x),nearest=Math.round(angle/(Math.PI/4))*Math.PI/4;
      const target=add(origin,{x:length*Math.cos(nearest),y:length*Math.sin(nearest)});
      if(distance(xy(target.x,target.y),xy(point.x,point.y))<10){snapPreview={point:target,label:`方向吸附 ${((Math.round(nearest*180/Math.PI)%360)+360)%360}°`};return target;}return point;
    }
    const navigation = [];
    function select(id, keepHistory = false){
      if(!keepHistory) navigation.length = 0;
      selected=id;
      inspector();
      objectList();
    }
    function navigate(id){
      select(id, true);
      $('nativeInspector').querySelector('[data-object-heading]')?.focus();
      api.render();
    }
    function pointLocation(id){
      const object=engine.getObject(id);
      if(object&&!api.visible(object))return null;
      const shape=engine.resolve(id);
      if(shape?.type!=='point'||!finitePoint(shape))return null;
      if(id.startsWith('feature:')&&!visible(id))return null;
      return shape;
    }
    function clearLocation(){
      locatedId=null;locationText='';marker.hidden=located.hidden=true;
    }
    function drawLocation(){
      if(!locatedId)return;
      const point=pointLocation(locatedId);
      if(!point){clearLocation();return;}
      const pos=xy(point.x,point.y);
      const visible=pos.x>=0&&pos.x<=state.cssW&&pos.y>=0&&pos.y<=state.cssH;
      marker.hidden=!visible;
      if(visible){marker.style.left=pos.x+'px';marker.style.top=pos.y+'px';}
      const needsCenter=nearViewEdge(pos);
      if(!needsCenter&&document.activeElement===recenter)canvas.focus({preventScroll:true});
      recenter.hidden=!needsCenter;
      located.toggleAttribute('data-outside-view',!visible);
      const value=title(locatedId)+describe(point);
      if(value!==locationText){
        locationText=value;locatedValue.textContent=value;
        window.DongMathInput?.formula(locatedValue,value);
      }
    }
    function nearViewEdge(pos){
      return pos.x<locationMargin||pos.x>state.cssW-locationMargin||
        pos.y<locationMargin||pos.y>state.cssH-locationMargin;
    }
    function locate(id){
      const point=pointLocation(id);
      if(!point)return;
      locatedId=id;located.hidden=false;
      if(nearViewEdge(xy(point.x,point.y)))api.centerPoint(point);
      $('objectManagerDialog').close();
      api.render();canvas.focus({preventScroll:true});api.showPoint();
    }
    recenter.addEventListener('click',()=>{
      const point=locatedId&&pointLocation(locatedId);
      if(!point){clearLocation();return;}
      api.centerPoint(point);
      api.render();
    });
    $('clearLocatedPoint').addEventListener('click',()=>{clearLocation();canvas.focus({preventScroll:true});});
    const objectSearch=$('boardObjectSearch'), objectFilter=$('boardObjectFilter');
    const clearFilters=$('resetBoardObjectFilters');
    function resetFilters(){
      objectSearch.value='';
      objectFilter.value='all';
    }
    function matchesFilter(row,filter){
      if(filter==='all')return true;
      if(!row.active)return false;
      if(filter==='visible')return row.shown&&!row.reason;
      if(filter==='hidden')return !row.shown;
      if(filter==='undefined')return !!row.reason;
      return true;
    }
    let objectListKey='';
    function objectList(){
      const box=$('boardObjects');if(!box)return;
      const query=normalizeObjectQuery(objectSearch.value.trim()),all=engine.objects();
      const names={circle_center:'圆心',circumcircle:'三点外接圆',perp_bisector:'垂直平分线',point:'点',line:'直线',circle:'圆',conic:'圆锥曲线',function:'函数',point_on:'曲线上动点',midpoint:'中点',intersection:'交点',tangent:'切线',normal:'法线',segment:'线段',ray:'射线',distance:'距离',angle_measure:'角度',angle_bisector:'角平分线',reflect_axis:'轴对称点',perpendicular:'垂线',parallel:'平行线'};
      const entries=all.map(object=>{
        const active=api.inCurrentPart(object);
        const reason=engine.invalidReason(object.id)||
          (active&&!api.visible({...object,visible:true})?'当前参数不满足题设条件':'');
        return {
          id:object.id, label:object.label||'未命名对象',
          type:names[object.op]||names[object.kind]||'关联构造',
          shown:object.visible!==false, active, reason,
          refs:object.kind==='through_points'?[object.a,object.b].filter(Boolean):sourceRefs(object).map(title),
          point:window.DongConstruct.pointObject(object)
        };
      });
      if(state.model&&!state.model.isFreeBoard)entries.unshift({id:'$conic',label:'主圆锥曲线',type:'主曲线（参数入口编辑）',shown:state.model.showConic!==false,active:true,refs:[],readonly:true});
      if(state.model&&!state.model.isFreeBoard){
        const ids=state.model.pairedChord?['$dynamic','$dynamic2']:['$dynamic'];
        for(const id of ids){
          const secondary=id==='$dynamic2';
          entries.push({id,label:title(id),type:'动直线',shown:api.dynamicLineLayerShown(secondary),
            active:api.dynamicLineInPart(secondary),refs:[],moving:true});
        }
      }
      for(const feature of listedFeatures()){
        entries.push({id:'feature:'+feature.name,label:feature.name,type:'题设 / 内置点（只读）',
          shown:api.featureLayerShown(feature),active:api.featureInPart(feature),
          refs:featureRefs(feature).map(title),reason:feature.missingReason,readonly:true,point:true});
      }
      const rows=entries.filter(o=>matchesFilter(o,objectFilter.value)&&(!query||normalizeObjectQuery(o.label+' '+o.type+' '+o.refs.join(' ')).includes(query)));
      clearFilters.hidden=!entries.length||(!query&&objectFilter.value==='all');
      $('boardObjectsCount').textContent=`（${rows.length}/${entries.length}）`;
      const key=JSON.stringify([selected,rows,entries.length===0]);if(key===objectListKey)return;objectListKey=key;
      const focus=document.activeElement,focusId=box.contains(focus)?focus.dataset.objectId:null,focusAction=focus?.dataset.objectAction;
      box.replaceChildren();
      if(!rows.length){const p=document.createElement('p');p.className='help';p.textContent=entries.length?'没有匹配的对象。':'暂无追加对象，可用作图工具添加点、线或曲线。';box.append(p);}
      for(const row of rows){
        const item=document.createElement('div');item.style.cssText='padding:.45rem 0;border-bottom:1px solid #dce5e8;overflow-wrap:anywhere';
        const show=document.createElement('input');show.type='checkbox';show.checked=row.shown;show.disabled=!!row.readonly;show.style.cssText='width:20px;min-height:20px;margin:0 .5rem 0 0;vertical-align:middle';show.setAttribute('aria-label','显示 '+row.label);show.dataset.objectId=row.id;show.dataset.objectAction='visibility';
        show.onchange=()=>{
          if(row.moving){api.setDynamicLineShown(row.id==='$dynamic2',show.checked);return;}
          const object=engine.getObject(row.id);
          if(object)api.transaction(()=>object.visible=show.checked);
        };
        const pick=document.createElement('button');pick.type='button';pick.className='button secondary';pick.textContent=row.label;pick.setAttribute('aria-pressed',String(selected===row.id));pick.dataset.objectId=row.id;pick.dataset.objectAction='select';pick.onclick=()=>{select(row.id);api.render();};
        item.append(show,pick);
        if(row.point){
          const button=document.createElement('button');button.type='button';button.className='button secondary board-object-locate';button.textContent='定位';
          button.dataset.objectId=row.id;button.dataset.objectAction='locate';
          button.setAttribute('aria-label','定位 '+row.label);
          button.disabled=!row.shown||!row.active||!!row.reason;
          button.onclick=()=>locate(row.id);
          item.append(button);
        }
        const detail=document.createElement('p');detail.className='help';detail.style.margin='.25rem 0';detail.textContent=row.type+(row.active?'':' · 不属于当前小问')+(row.reason?' · '+row.reason:'')+(row.refs.length?' · 依赖：'+row.refs.join('、'):'');item.append(detail);box.append(item);
      }
      if(focusId){
        const previous=Array.from(box.querySelectorAll('[data-object-id]')).find(n=>n.dataset.objectId===focusId&&n.dataset.objectAction===focusAction);
        (previous||objectFilter).focus({preventScroll:true});
      }
    }
    objectSearch.addEventListener('input',objectList);
    objectFilter.addEventListener('change',objectList);
    clearFilters.addEventListener('click',()=>{resetFilters();objectList();objectSearch.focus();});
    $('openObjectManager')?.addEventListener('click',()=>{navigation.length=0;objectList();$('objectInspectorSlot').append($('nativeInspector'));$('objectManagerDialog').showModal();inspector();});
    $('closeObjectManager')?.addEventListener('click',()=>$('objectManagerDialog').close());
    $('objectManagerDialog')?.addEventListener('close',()=>{$('nativeInspectorHome').append($('nativeInspector'));});
    function title(id){
      if(id==='$conic')return '主圆锥曲线';
      if(id==='$dynamic')return state.model?.dynamicLineLabel||'动直线';
      if(id==='$dynamic2')return state.model?.pairedChord?.lineLabel||'l′';
      if(id?.startsWith('feature:'))return id.slice(8);
      return engine.getObject(id)?.label||staged.find(o=>o.id===id)?.label||'对象';
    }
    function listedFeatures(){
      const named=new Map();
      for(const feature of api.features())if(!named.has(feature.name))named.set(feature.name,feature);
      const model=state.model;
      if(model&&!model.isFreeBoard){
        // Keep declared branches inspectable when a moving secant loses an intersection.
        // These entries live in the inspector only. The renderer receives finite points.
        const addMissing=(labels,secondary)=>{
          for(const name of labels){
            if(typeof name!=='string'||!name||named.has(name))continue;
            named.set(name,{name,nativeDynamic:true,nativeSecondary:secondary,
              missingReason:'当前角度下，此分支没有有限实交点。'});
          }
        };
        addMissing(model.dynamicIntersectionLabels||['A','B'],false);
        if(model.pairedChord)addMissing(model.pairedChord.labels||['C','D'],true);
      }
      return [...named.values()];
    }
    function featureRefs(feature){
      return feature?.nativeDynamic?[feature.nativeSecondary?'$dynamic2':'$dynamic','$conic']:[];
    }
    function sourceRefs(object){
      if(object?.kind==='through_points'){
        if(!api.visible({...object,visible:true}))return [];
        return [engine.namedPointRef(object.a),engine.namedPointRef(object.b)].filter(Boolean);
      }
      return Array.isArray(object?.refs)?object.refs.filter(ref=>typeof ref==='string'&&ref):[];
    }
    function appendRelations(box,label,ids,features){
      if(!ids.length)return;
      const group=document.createElement('div');
      group.className='object-relations';
      group.setAttribute('role','group');
      group.setAttribute('aria-label',label);
      const heading=document.createElement('span');
      heading.textContent=label;
      group.append(heading);
      for(const id of new Set(ids)){
        const button=document.createElement('button');
        button.type='button';
        button.className='button secondary';
        button.dataset.relatedObject=id;
        button.textContent=title(id);
        const exists=engine.getObject(id)||(
          id==='$conic'?!state.model?.isFreeBoard:
          id==='$dynamic'?state.model&&!state.model.isFreeBoard:
          id==='$dynamic2'?state.model?.pairedChord:
          id.startsWith('feature:')&&features.some(point=>point.name===id.slice(8))
        );
        button.disabled=!exists;
        if(!exists)button.title='源对象当前不可查看';
        button.onclick=()=>{
          if($('objectManagerDialog').open && selected !== id) navigation.push(selected);
          navigate(id);
        };
        group.append(button);
      }
      box.append(group);
    }
    function describe(shape,object){
      if(object?.kind==='function'){
        const builder=window.DongEquationBuilder,template=builder?.templates?.function?.find(item=>item.id===object.family);
        if(!template)return '函数类型尚不支持';
        if(!template.fields.every(field=>Number.isFinite(object.params?.[field.key])))return '函数参数缺失或不是有限数值';
        try{return builder.buildTemplate(template,object.params).equation;}catch(error){return '函数参数无效：'+(error.message||'请检查参数');}
      }
      if(!shape)return '暂未定义：检查依赖对象是否存在，或两条曲线当前是否相交。';
      const equation=window.DongEquationBuilder?.curveEquation(object);if(equation)return equation;
      if(shape.type==='point')return `(${fmt(shape.x)}, ${fmt(shape.y)})`;
      if(shape.type==='circle')return `(x − ${fmt(shape.x)})² + (y − ${fmt(shape.y)})² = ${fmt(shape.r*shape.r)}`;
      if(shape.type==='measure'){
        if(shape.measurement==='angle')return `角度 = ${angleValue(shape)}，sin = ${fmt(shape.sine)}，cos = ${fmt(shape.cosine)}`;
        return `距离 = ${fmt(shape.value)}`;
      }
      if(shape.vector)return `向量 = (${fmt(shape.d.x)}, ${fmt(shape.d.y)})，模长 = ${fmt(Math.hypot(shape.d.x,shape.d.y))}`;
      if(shape.type==='line'){
        let equation;
        if(Math.abs(shape.d.x)<EPS)equation=`x = ${fmt(shape.o.x)}`;
        else{
          const m=shape.d.y/shape.d.x,b=shape.o.y-m*shape.o.x;
          equation=`y = ${fmt(m)}x ${b<0?'−':'+'} ${fmt(Math.abs(b))}`;
        }
        return Number.isFinite(shape.halfAngle)?equation+'，两侧角各为 '+angleValue({value:shape.halfAngle}):equation;
      }
      return '圆锥曲线：拖动中心和蓝色手柄调整参数';
    }
    function inspector(){
      const box=$('nativeInspector');if(!selected){box.textContent='点击画板上的对象，查看坐标、方程与构造关系。';return;}
      box.replaceChildren();
      const heading=document.createElement('strong');
      heading.textContent=title(selected);heading.tabIndex=-1;heading.dataset.objectHeading='';
      box.append(heading);
      if($('objectManagerDialog').open && navigation.length){
        const back=document.createElement('button');
        back.type='button';
        back.className='button secondary';
        back.textContent='返回 '+title(navigation[navigation.length-1]);
        back.onclick=()=>navigate(navigation.pop());
        box.append(back);
      }
      const features=listedFeatures();
      const feature=features.find(point=>'feature:'+point.name===selected);
      const object=engine.getObject(selected),p=document.createElement('p');
      p.dataset.liveEquation='';
      if(selected==='$conic')p.textContent=api.primaryEquation?.()||describe(engine.resolve(selected));
      else p.textContent=feature?.missingReason||engine.invalidReason(selected)||describe(engine.resolve(selected),object);
      box.append(p);
      if(object&&!api.visible(object)){
        const status=document.createElement('p');
        status.className='help';
        if(!api.inCurrentPart(object))status.textContent='此对象不在当前小问的图层中。';
        else if(object.visible===false)status.textContent='此对象已隐藏。';
        else status.textContent='当前参数不满足题设条件。';
        box.append(status);
      }
      const moving=selected==='$dynamic'||selected==='$dynamic2';
      if(!object&&!moving){const note=document.createElement('p');note.className='help';note.textContent='主曲线和题设 / 内置点在此只读，避免误改题设或断开构造；主曲线请在参数入口编辑。';box.append(note);}
      if(selected==='$conic'&&api.openBoardParameters){const edit=document.createElement('button');edit.className='button secondary';edit.textContent='调节主曲线参数';edit.dataset.primaryParameters='';edit.onclick=()=>{$('objectManagerDialog').close();api.openBoardParameters();};box.append(edit);}
      if(moving){
        const secondary=selected==='$dynamic2';
        if(!api.dynamicLineVisible(secondary)){
          const note=document.createElement('p');
          note.className='help';
          note.textContent=api.dynamicLineInPart(secondary)?'此直线已隐藏。':'此直线不在当前小问的图层中。';
          box.append(note);
        }
        if(state.model.showDynamic!==false){
          const edit=document.createElement('button');
          edit.type='button';edit.className='button secondary';edit.textContent='调节动直线角度';
          edit.onclick=()=>{$('objectManagerDialog').close();api.openBoardParameters('$dynamic',secondary?'theta2':'theta');};
          box.append(edit);
        }
      }
      const sources=object?sourceRefs(object):featureRefs(feature);
      appendRelations(box,'查看依赖',sources,features);
      if(object?.kind==='through_points'&&sources.length!==2){
        const endpoints=document.createElement('p');
        endpoints.className='help';
        endpoints.textContent='端点 '+[object.a,object.b].filter(Boolean).join('、');
        box.append(endpoints);
      }
      const dependents=engine.objects().filter(item=>item.id!==selected&&sourceRefs(item).includes(selected)).map(item=>item.id);
      for(const feature of features)if(featureRefs(feature).includes(selected))dependents.push('feature:'+feature.name);
      appendRelations(box,'依赖此对象的构造',dependents,features);
      if($('objectManagerDialog').open&&pointLocation(selected)){
        const button=document.createElement('button');
        button.type='button';button.className='button secondary board-inspector-locate';
        button.textContent='在画板上定位';
        const id=selected;
        button.onclick=()=>locate(id);
        box.append(button);
      }
      if(object){
        if(api.editableConic?.(object)){const edit=document.createElement('button');edit.className='button secondary';edit.textContent='编辑曲线参数';edit.onclick=()=>api.editConic(object.id);box.append(edit);}
        if(object.op==='line_angle'){
          const field=document.createElement('label');field.textContent='倾斜角（度，可填分数或 π）';
          const angle=document.createElement('input');angle.id='nativeLineAngle';angle.type='text';angle.inputMode='decimal';angle.value=window.DongNumber?.input(object.angle)??String(object.angle);angle.setAttribute('aria-label','过点直线倾斜角');
          const apply=document.createElement('button');apply.textContent='应用角度';apply.className='button secondary';
          apply.onclick=()=>{try{const value=window.DongEquationBuilder.scalar(angle.value);api.transaction(()=>object.angle=((value%180)+180)%180);hint(`直线始终经过 ${title(object.refs[0])}；拖动直线可旋转。`);}catch(error){hint(error.message);}};
          const keyboard=document.createElement('button');keyboard.textContent='数学键盘';keyboard.dataset.openMathKeyboard='';keyboard.dataset.mathTarget='#nativeLineAngle';keyboard.dataset.mathScope='#nativeInspector';
          field.append(angle);box.append(field,apply,keyboard);
        }
        const rename=document.createElement('input');rename.setAttribute('aria-label','对象名称');rename.value=object.label||'';rename.maxLength=24;rename.title='修改名称，不改变构造关系';
        const feedback=document.createElement('p');feedback.className='help';feedback.dataset.objectFeedback='';feedback.setAttribute('role','status');
        rename.onchange=()=>{if(rename.value.trim()===object.label){feedback.textContent='';return;}try{api.transaction(()=>engine.renameObject(object.id,rename.value));feedback.textContent='名称已更新，关联直线与多边形顶点已同步。';}catch(error){feedback.textContent=error.message;rename.value=object.label||'';}};box.append(rename,feedback);
        const row=document.createElement('div');row.className='native-inspector-actions';
        const toggle=document.createElement('button');toggle.textContent=object.visible===false?'显示对象':'隐藏对象';toggle.onclick=()=>{api.transaction(()=>object.visible=object.visible===false);inspector();};
        const remove=document.createElement('button'),count=engine.descendants(selected).size;remove.textContent=count>1?`删除及关联 (${count})`:'删除对象';remove.onclick=()=>removeObject(selected);row.append(toggle,remove);box.append(row);
        const bind=document.createElement('select');bind.setAttribute('aria-label','构造所属小问');const all=document.createElement('option');all.value='';all.textContent='所有小问显示';bind.append(all);
        for(const part of state.solution?.parts||[]){if(!part.index)continue;const option=document.createElement('option');option.value=part.index;option.textContent=part.label||`第 ${part.index} 问`;bind.append(option);}
        if(object.part!=null&&!Array.from(bind.options).some(o=>Number(o.value)===Number(object.part))){const option=document.createElement('option');option.value=object.part;option.textContent=`第 ${object.part} 问`;bind.append(option);}
        bind.value=object.part??'';bind.onchange=()=>api.transaction(()=>{delete object.parts;if(bind.value==='')delete object.part;else object.part=Number(bind.value);});box.append(bind);
      }
    }
    function showSelection(){
      const summary=pending.length?'已选 '+pending.map(title).join(' → '):'';
      if(selectionSummary.textContent!==summary)selectionSummary.textContent=summary;
      stepBack.hidden=!pending.length;
    }
    function resetPending(){pending=[];staged=[];hover=null;pointer=null;snapPreview=null;showSelection();}
    function stepBackSelection(){
      const last=pending.pop();
      if(!last)return;
      if(!pending.includes(last))staged=staged.filter(obj=>obj.id!==last);
      hover=null;snapPreview=null;
      showSelection();hint(instruction());api.render();
      canvas.focus({preventScroll:true});
    }
    function updateToolState(){
      toolButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.construct===tool)));
      toolState.hidden=!tool;
      toolName.textContent=tool?titles[tool]:'';
    }
    function setTool(value){
      resetPending();
      if(value){api.ensureScene();api.stopMotion();}
      tool=value;engine.ensureIds();
      updateToolState();
      if(tool){$('moveMode').setAttribute('aria-pressed','false');$('panMode').setAttribute('aria-pressed','false');hint(instruction());}
      api.render();
    }
    function instruction(){
      if(tool==='angle_measure'||tool==='angle_bisector')return [
        '先选择第一条边上的点。',
        '再选择角的顶点。',
        '最后选择另一条边上的点。'
      ][pending.length]+' 点空白处可创建新点。';
      if(tool==='circle_center')return '点击要标记的圆周，圆心会跟随这个圆移动。';
      if(tool==='circumcircle')return `依次选择三个不共线的点（${pending.length}/3）。也可点击空白处新建点。`;
      if(tool==='perp_bisector')return pending.length?'再选另一端点，生成始终平分并垂直于两点连线的直线。':'选择两个不同的点，建立垂直平分线。';
      if(['tangent','normal'].includes(tool))return pending.length?`已选 ${title(pending[0])}。再点曲线上的位置或已有点，创建${titles[tool]}；拖动该点可联动。`:`先点击要作${titles[tool]}的圆或圆锥曲线，再选曲线上的点。`;
      if(tool==='line_angle')return pending.length?'定点已锁定。点击确定方向；靠近水平、竖直或 45° 时自动吸附。':'先点击要经过的定点；靠近已有点会吸附，空白处可以新建定点。';
      if(tool==='point')return '靠近点、交点或曲线时显示吸附提示；在曲线上建点后，点会跟随该曲线。';
      if(tool==='reflect_x'||tool==='reflect_y')return `点击一个点，生成关于 ${tool==='reflect_x'?'x':'y'} 轴的联动对称点。`;
      if(tool==='intersection')return pending.length?'再选择另一条直线、圆或圆锥曲线。':'依次点击两个图形求交点。支持线线、线圆、圆圆、直线与任意已添加圆锥曲线。';
      if(['parallel','perpendicular','foot'].includes(tool))return pending.length?'再点击一条作为参照的直线。':'先选一个点（也可点击空白处新建），再选参照直线。';
      return pending.length?(tool==='circle'?'再选择圆周上的点，或点击空白处。':'再选择第二个点，或点击空白处。'):(tool==='circle'?'先选择圆心，或点击空白处创建圆心。':'依次选择两个点；空白处会自动创建点。');
    }
    function curveTarget(screen,id){
      const shape=engine.resolve(id),existing=pointAt(screen,18);
      if(existing)return curveLine(existing,shape)?{point:existing,ref:existing.id}:{error:`点 ${title(existing.id)} 不在所选曲线上。`};
      const parameter=engine.project(id,api.world(screen)),point=parameter&&engine.pointOn(id,parameter);
      return point&&distance(xy(point.x,point.y),screen)<=18?{point,parameter}:{error:'请在已选曲线上点击，不要在曲线外建立假的切点。'};
    }
    function pickPoint(screen){
      const candidate=pointSnap(screen);snapPreview=candidate;if(candidate?.ref)return candidate.ref;
      let obj;if(candidate?.op){obj={id:uid(),kind:'construction',op:candidate.op,refs:candidate.refs,label:label('P'),visible:true};if(candidate.op==='point_on'){obj.t=candidate.t;if(candidate.branch!=null)obj.branch=candidate.branch;}else obj.branch=candidate.branch;}
      else{let p=api.snap(api.world(screen));if(pending.length===1&&['line','segment','ray'].includes(tool)){const origin=pendingPoint(pending[0]);if(finitePoint(origin))p=directionPoint(origin,p);}obj={id:uid(),kind:'point',label:label('P'),...p,visible:true};}
      staged.push(obj);return obj.id;
    }
    function pendingPoint(id){const obj=staged.find(o=>o.id===id);if(!obj)return engine.resolve(id);if(obj.kind==='point')return obj;if(obj.op==='point_on')return engine.pointOn(obj.refs[0],obj);if(obj.op==='intersection')return intersect(engine.resolve(obj.refs[0]),engine.resolve(obj.refs[1]))[obj.branch||0];return null;}
    function commit(objects){
      api.transaction(()=>{for(const obj of [...staged,...objects]){if(state.activePart!=null)obj.part=state.activePart;obj.source='user';state.model.objects.push(obj);}});
      if(objects.length)select(objects[0].id);resetPending();hint(`已创建${titles[tool]}。可继续作图，或退出工具后拖动图形。`);api.render();
    }
    function click(screen){
      if(!tool)return;
      if(tool==='circle_center'){
        const circle=shapeAt(screen,[],circleCenter);
        if(!circle){hint('请点在圆周上。');return;}
        const existing=engine.objects().find(o=>o.op==='circle_center'&&o.refs?.[0]===circle.id&&visible(o.id));
        if(existing){select(existing.id);hint('已选中圆心 '+title(existing.id)+'。');api.render();return;}
        commit([{id:uid(),kind:'construction',op:tool,refs:[circle.id],label:label('O'),visible:true}]);return;
      }
      if(['tangent','normal'].includes(tool)){
        if(!pending.length){const curve=shapeAt(screen,[],curveCoefficients);if(!curve){hint('请先点击圆、椭圆、双曲线或抛物线。');return;}pending.push(curve.id);hover=null;hint(instruction());api.render();return;}
        const curveId=pending[0],candidate=curveTarget(screen,curveId);if(candidate.error){hint(candidate.error);return;}let ref=candidate.ref;
        if(!ref){
          const obj={id:uid(),kind:'construction',op:'point_on',refs:[curveId],...candidate.parameter,label:label('T'),visible:true};staged.push(obj);ref=obj.id;
        }
        const op=tool;commit([{id:uid(),kind:'construction',op,refs:[ref,curveId],label:label(op==='tangent'?'切线':'法线'),visible:true}]);return;
      }
      if(tool==='point'){
        const id=pickPoint(screen),obj=staged.find(item=>item.id===id);
        if(!obj){select(id);hint(`已选中点 ${title(id)}，没有重复建立重合点。`);api.render();return;}
        staged=staged.filter(item=>item.id!==id);commit([obj]);return;
      }
      if(tool==='angle_measure'||tool==='angle_bisector'){
        const stagedBefore=staged.length,ref=pickPoint(screen),point=pendingPoint(ref);
        const adjacent=pending.length&&pendingPoint(pending.at(-1));
        if(!finitePoint(point)||adjacent&&distance(point,adjacent)<=EPS){
          staged.length=stagedBefore;
          hint('角的顶点和边上的点须分开，请另选一点。');
          return;
        }
        pending.push(ref);
        if(pending.length<3){hint(instruction());api.render();return;}
        const names=pending.map(title);
        const name=tool==='angle_bisector'?label('ℓ'):'∠'+names.join(names.every(name=>/^[A-Z][₀-₉′]*$/.test(name))?'':'·');
        commit([{id:uid(),kind:'construction',op:tool,refs:[...pending],label:name,visible:true}]);
        return;
      }
      if(tool==='circumcircle'){
        const stagedBefore=staged.length,ref=pickPoint(screen),p=pendingPoint(ref),prior=pending.map(pendingPoint);
        if(!p||prior.some(q=>!q||distance(q,p)<EPS)){staged.length=stagedBefore;hint('三个点不能重合，请选择另一点。');return;}
        if(prior.length===2){const u=sub(prior[1],prior[0]),v=sub(p,prior[0]);if(Math.abs(cross(u,v))<=1e-10*norm(u)*norm(v)){staged.length=stagedBefore;hint('三点共线或接近共线，请重新选择第三点。');return;}}
        pending.push(ref);if(pending.length<3){hint(instruction());api.render();return;}
        commit([{id:uid(),kind:'construction',op:'circumcircle',refs:[...pending],label:label('c'),visible:true}]);return;
      }
      if(tool==='reflect_x'||tool==='reflect_y'){
        const ref=pickPoint(screen),source=pendingPoint(ref);if(!source){hint('请先选择一个可确定坐标的点。');return;}
        commit([{id:uid(),kind:'construction',op:'reflect_axis',refs:[ref],axis:tool==='reflect_x'?'x':'y',axisValue:0,label:label('R'),visible:true}]);return;
      }
      if(tool==='line_angle'&&pending.length){
        const origin=pendingPoint(pending[0]);
        if(!finitePoint(origin)){resetPending();hint('定点当前未定义，请重新选择。');return;}
        const candidate=pointSnap(screen),end=candidate?.point||directionPoint(origin,api.snap(api.world(screen)));
        if(distance(origin,end)<EPS){hint('方向点不能与定点重合，请在离定点较远处点击。');return;}
        const angle=((Math.atan2(end.y-origin.y,end.x-origin.x)*180/Math.PI)%180+180)%180;
        commit([{id:uid(),kind:'construction',op:'line_angle',refs:[pending[0]],angle,label:label('ℓ'),visible:true}]);return;
      }
      if(tool==='intersection'){
        const found=shapeAt(screen,pending);if(!found){hint('请点在图形线上。');return;}pending.push(found.id);
        if(pending.length===2){const a=engine.resolve(pending[0]),b=engine.resolve(pending[1]);
          if(!(a?.type==='line'||b?.type==='line'||a?.type==='circle'&&b?.type==='circle')){pending.pop();hint('这组曲线求交尚不支持，请选择直线与曲线或两个圆。');return;}
          if(!intersect(a,b).length){pending.pop();hint('这两个对象当前没有唯一的实交点。请调整图形后重试。');return;}
          const result=[],count=a.type==='line'&&b.type==='line'?1:2;for(let i=0;i<count;i++){const obj={id:uid(),kind:'construction',op:'intersection',refs:[...pending],branch:i,label:label('I'),visible:true};staged.push(obj);result.push(obj);}
          // Staged labels reserve unique names; append each object exactly once.
          staged=staged.filter(o=>!result.includes(o));commit(result);
        }else hint(instruction());api.render();return;
      }
      if(['parallel','perpendicular','foot'].includes(tool)&&pending.length){
        const line=shapeAt(screen,[],shape=>shape?.type==='line');if(!line){hint('请点击参照直线；不要点击圆。');return;}pending.push(line.id);
      }else pending.push(pickPoint(screen));
      if(pending.length<2){hint(instruction());api.render();return;}
      const a=pendingPoint(pending[0]),b=pendingPoint(pending[1]);
      if(!['parallel','perpendicular','foot'].includes(tool)&&(pending[0]===pending[1]||!a||!b||distance(a,b)<EPS)){pending.pop();if(staged.length&&staged.at(-1).id!==pending[0])staged.pop();hint('两个点不能重合，请选择另一点。');return;}
      const prefix={line:'ℓ',segment:'s',ray:'r',circle:'c',midpoint:'M',parallel:'ℓ',perpendicular:'ℓ',perp_bisector:'ℓ',foot:'H',distance:'d'}[tool];
      commit([{id:uid(),kind:'construction',op:tool,refs:[...pending],label:label(prefix),visible:true}]);
    }
    function drawAngle(shape,name){
      const vertex=xy(shape.x,shape.y);
      const from={x:shape.from.x,y:-shape.from.y},to={x:shape.to.x,y:-shape.to.y};
      const pxPerUnit=state.cssW/(state.view.xmax-state.view.xmin);
      const radius=Math.min(23,shape.left*pxPerUnit*.75,shape.right*pxPerUnit*.75);
      const color=shape.isRight?'#08786b':'#885724';
      if(radius>=4){
        const start=add(vertex,mul(from,radius)),end=add(vertex,mul(to,radius));
        ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
        ctx.moveTo(start.x,start.y);ctx.lineTo(vertex.x,vertex.y);ctx.lineTo(end.x,end.y);
        if(shape.isRight){
          const corner=add(start,mul(to,radius));
          ctx.moveTo(start.x,start.y);ctx.lineTo(corner.x,corner.y);ctx.lineTo(end.x,end.y);
        }else if(Math.abs(shape.sweep)>EPS){
          const angle=Math.atan2(from.y,from.x);
          ctx.moveTo(start.x,start.y);
          ctx.arc(vertex.x,vertex.y,radius,angle,angle-shape.sweep,shape.sweep>0);
        }
        ctx.stroke();ctx.restore();
      }
      const half=Math.atan2(shape.from.y,shape.from.x)+shape.sweep/2;
      const offset=(radius+11)/pxPerUnit;
      api.annotation(name+' = '+angleValue(shape),{
        x:shape.x+offset*Math.cos(half),y:shape.y+offset*Math.sin(half)
      },color);
    }
    function draw(){
      if(!state.model){objectList();return;}engine.ensureIds();objectList();
      const invalid=engine.objects().filter(obj=>(obj.kind==='construction'||linkedCurveLine(obj))&&api.visible(obj)&&!engine.resolve(obj.id)).map(obj=>(obj.label||'未命名')+'：'+engine.invalidReason(obj.id));
      for(const obj of state.model.objects||[]){if(obj.kind!=='construction'||!api.visible(obj))continue;const shape=engine.resolve(obj.id);if(!shape)continue;
        const color=selected===obj.id?'#f09819':'#7060b7';
        if(shape.type==='point'){api.point(shape,color,obj.label);const s=xy(shape.x,shape.y);ctx.save();ctx.strokeStyle=color;ctx.strokeRect(s.x-6,s.y-6,12,12);ctx.restore();}
        else if(shape.type==='line'){const ends=api.clip(shape);if(ends){api.path([ends.a,ends.b],color,2.2);api.annotation(obj.label,ends.b,color);
          if(shape.vector&&Math.hypot(ends.b.x-shape.o.x-shape.d.x,ends.b.y-shape.o.y-shape.d.y)<EPS){
            const start=xy(shape.o.x,shape.o.y),end=xy(ends.b.x,ends.b.y),angle=Math.atan2(end.y-start.y,end.x-start.x);
            if(Math.hypot(end.x-start.x,end.y-start.y)>1){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=2.2;ctx.beginPath();for(const side of [-1,1]){ctx.moveTo(end.x,end.y);ctx.lineTo(end.x-9*Math.cos(angle+side*.45),end.y-9*Math.sin(angle+side*.45));}ctx.stroke();ctx.restore();}
          }
        }}
        else if(shape.type==='circle'){api.path(Array.from({length:181},(_,i)=>({x:shape.x+shape.r*Math.cos(i*Math.PI/90),y:shape.y+shape.r*Math.sin(i*Math.PI/90)})),color,2.2);api.annotation(obj.label,{x:shape.x+shape.r,y:shape.y},color);}
        else if(shape.measurement==='angle')drawAngle(shape,obj.label);
        else if(shape.type==='measure'){const atMaximum=!state.model.unrestrictedMotion&&Number.isFinite(obj.maximum)&&Math.abs(shape.value-obj.maximum)<1e-7;api.annotation(obj.label+' = '+fmt(shape.value)+(atMaximum?'（达到最大值）':''),shape,atMaximum?'#bc355c':'#886012');}
      }
      for(const obj of staged){
        const p=pendingPoint(obj.id);
        if(finitePoint(p))api.point(p,'#f09819',obj.label);
      }
      if(['tangent','normal'].includes(tool)&&pending.length===1&&finitePoint(hover)){const line=curveLine(hover,engine.resolve(pending[0]),tool==='normal'),ends=line&&api.clip(line);if(ends){ctx.save();ctx.setLineDash([5,5]);api.path([ends.a,ends.b],'#f09819',1.6);ctx.restore();}}
      for(const id of pending){const p=pendingPoint(id);if(finitePoint(p)){const s=xy(p.x,p.y);ctx.save();ctx.beginPath();ctx.arc(s.x,s.y,10,0,Math.PI*2);ctx.strokeStyle='#f09819';ctx.lineWidth=2;ctx.stroke();ctx.restore();}}
      if(tool==='angle_bisector'&&pending.length===2&&finitePoint(hover)){
        const first=pendingPoint(pending[0]),vertex=pendingPoint(pending[1]);
        const preview=angleBisector(first,vertex,hover),ends=preview&&api.clip(preview);
        if(ends){
          ctx.save();ctx.setLineDash([5,5]);
          api.path([first,vertex,hover],'#885724',1.2);
          api.path([ends.a,ends.b],'#f09819',1.6);
          ctx.restore();
        }
      }
      if(pending.length===1&&hover){const a=pendingPoint(pending[0]);if(finitePoint(a)){ctx.save();ctx.setLineDash([5,5]);if(tool==='circle'){const r=distance(a,hover);api.path(Array.from({length:91},(_,i)=>({x:a.x+r*Math.cos(i*Math.PI/45),y:a.y+r*Math.sin(i*Math.PI/45)})),'#f09819',1.4);}else if(['line','line_angle','segment','ray','midpoint','distance'].includes(tool)){const shape={type:'line',o:a,d:sub(hover,a),segment:tool!=='line'&&tool!=='line_angle'},ends=api.clip(shape);if(ends)api.path([ends.a,ends.b],'#f09819',1.4);}ctx.restore();}}
      if(snapPreview&&finitePoint(snapPreview.point)){const s=xy(snapPreview.point.x,snapPreview.point.y);ctx.save();ctx.strokeStyle='#087f80';ctx.lineWidth=2;ctx.beginPath();ctx.arc(s.x,s.y,10,0,Math.PI*2);ctx.stroke();ctx.restore();api.annotation(snapPreview.label,snapPreview.point,'#087f80');}
      if($('snapStatus'))$('snapStatus').textContent=snapPreview?.label||'';
      $('undefinedObjects').textContent=invalid.length?'暂未定义：'+invalid.join('；')+'。恢复条件后会自动出现。':'';
      drawLocation();
      if(selected&&!$('nativeInspector').contains(document.activeElement))inspector();
    }
    function hit(screen,touch){
      const threshold=touch?22:13;
      const point=pointAt(screen,threshold),obj=point&&engine.getObject(point.id);
      if(obj?.kind==='construction')return {type:'native',id:obj.id,label:obj.label,point:{x:point.x,y:point.y}};
      const line=shapeAt(screen),object=line&&engine.getObject(line.id);if(object&&(object.kind==='construction'||linkedCurveLine(object)||['circle','conic'].includes(object.kind)))return {type:'native',id:line.id,label:title(line.id)};
      return null;
    }
    function begin(target){
      select(target.id);const obj=engine.getObject(target.id);
      if(window.DongMotion?.unrestricted(state.model)&&(obj.kind==='construction'||linkedCurveLine(obj))){
        const shape=engine.resolve(target.id);
        if(['point','line','circle'].includes(shape?.type)){target.override=JSON.parse(JSON.stringify(shape));return true;}
      }
      if(['circle','conic'].includes(obj.kind)){hint('已选中曲线。双击可编辑参数；拖动蓝色中心或半轴手柄可调整形状。');return false;}
      if(obj.op==='line_angle')return true;
      if(obj.op==='point_on')return true;
      const refs=['line','segment','ray','circle'].includes(obj.op)?obj.refs:['parallel','perpendicular'].includes(obj.op)?[obj.refs[0]]:[];
      const free=refs.map(ref=>engine.freePoint(ref));
      if(!free.length||free.some(p=>!p)){hint('这个对象由构造关系决定，不能独立拖动。请拖动它依赖的源点；依赖关系已显示在右侧。');return false;}
      target.free=free;target.starts=free.map(p=>p.get());return true;
    }
    function move(target,p,dx,dy){const obj=engine.getObject(target.id);
      if(target.override){const initial=target.override,shape=initial.type==='point'?{type:'point',...p}:initial.type==='line'?{...initial,o:{x:initial.o.x+dx,y:initial.o.y+dy}}:{...initial,x:initial.x+dx,y:initial.y+dy};window.DongMotion.setOverride(state.model,target.id,shape);return;}
      if(obj.op==='line_angle'){const origin=engine.resolve(obj.refs[0]);if(origin&&distance(origin,p)>EPS){snapPreview=null;const end=directionPoint(origin,p);obj.angle=((Math.atan2(end.y-origin.y,end.x-origin.x)*180/Math.PI)%180+180)%180;}}else if(obj.op==='point_on'){if(!engine.dragDriver(obj.id,p))hint('已保留最近合法位置；该点受轨迹、范围或分支约束。');}else target.free?.forEach((ref,i)=>ref.set(api.snap({x:target.starts[i].x+dx,y:target.starts[i].y+dy})));}
    function removeObject(id){
      if(!engine.getObject(id))return;const removed=engine.descendants(id);
      api.transaction(()=>{state.model.objects=state.model.objects.filter(o=>!removed.has(o.id));state.model.lines=state.model.lines.filter(o=>!removed.has(o.id));});
      if(removed.has(selected))select(null);hint(`已删除 ${removed.size} 个对象（含关联构造）；点击撤销可恢复。`);
    }
    function fromEvent(e){const box=canvas.getBoundingClientRect();return {x:e.clientX-box.left,y:e.clientY-box.top};}
    canvas.addEventListener('dblclick',e=>{if(tool)return;const found=shapeAt(fromEvent(e),[],curveCoefficients),object=found&&engine.getObject(found.id);if(api.editableConic?.(object)){e.preventDefault();api.editConic(object.id);}});
    canvas.addEventListener('pointerdown',e=>{if(!tool||e.button>0)return;e.stopImmediatePropagation();e.preventDefault();pointer={id:e.pointerId,start:fromEvent(e)};canvas.setPointerCapture(e.pointerId);},{capture:true});
    canvas.addEventListener('pointermove',e=>{if(!tool)return;e.stopImmediatePropagation();const screen=fromEvent(e);if(['tangent','normal'].includes(tool)&&pending.length){const target=curveTarget(screen,pending[0]);hover=target.point||null;snapPreview=hover?{point:hover,label:titles[tool]+'预览 · '+title(pending[0])}:null;}else{snapPreview=pointSnap(screen);hover=snapPreview?.point||api.snap(api.world(screen));if(!snapPreview&&pending.length===1&&['line','line_angle','segment','ray'].includes(tool)){const origin=pendingPoint(pending[0]);if(finitePoint(origin))hover=directionPoint(origin,hover);}}api.render();},{capture:true});
    canvas.addEventListener('pointerleave',()=>{hover=null;snapPreview=null;if($('snapStatus'))$('snapStatus').textContent='';api.render();});
    canvas.addEventListener('pointerup',e=>{if(!tool)return;e.stopImmediatePropagation();e.preventDefault();if(pointer?.id===e.pointerId&&distance(pointer.start,fromEvent(e))<18){click(fromEvent(e));showSelection();}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);pointer=null;},{capture:true});
    canvas.addEventListener('pointercancel',e=>{if(!tool)return;e.stopImmediatePropagation();if(pointer?.id===e.pointerId)cancelTouch();},{capture:true});
    canvas.addEventListener('lostpointercapture',e=>{if(pointer?.id===e.pointerId)cancelTouch();});
    toolButtons.forEach(button=>button.addEventListener('click',()=>{setTool(button.dataset.construct);api.showTool();}));
    stepBack.addEventListener('click',stepBackSelection);
    exitTool.addEventListener('click',()=>{$('moveMode').click();canvas.focus({preventScroll:true});});
    $('moveMode').addEventListener('click',()=>setTool(null));$('panMode').addEventListener('click',()=>setTool(null));
    $('undoDrag').addEventListener('click',()=>{resetPending();select(null);});$('redoDrag').addEventListener('click',()=>{resetPending();select(null);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){if(tool)$('moveMode').click();else clearLocation();}if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase()))resetPending();});
    inspector();objectList();
    function cancelTouch(){
      if(!pointer)return;
      pointer=null;hover=null;snapPreview=null;api.render();
    }
    function partChanged(){
      clearLocation();
      if(!tool)return;
      resetPending();hint(instruction());
    }
    return {engine,draw,hit,begin,move,cancelTouch,partChanged,active:()=>!!tool,select,selectedId:()=>selected,refreshObjects:objectList,remove:removeObject,description:id=>describe(engine.resolve(id)),hoverPoint(screen,threshold=14){const found=pointAt(screen,threshold);return found?{name:title(found.id),x:found.x,y:found.y}:null;},reset(){resetPending();clearLocation();resetFilters();tool=null;selected=null;updateToolState();inspector();objectList();}};
  }
  const pointOps=new Set(['circle_center','point_on','inverse','midpoint','reflect_axis','reflect_center','foot','ellipse_tangent_point','intersection','second_intersection']);
  const pointObject=item=>item.kind==='point'||item.kind==='construction'&&pointOps.has(item.op);
  window.DongConstruct={createEngine,intersect,conicShape,pointObject,attach};
})();
