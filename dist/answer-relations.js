/* Convert explicit written relations to data-only construction specifications. */
(function (root) {
  'use strict';
  const point = '[A-Z](?:\\d{1,3})?′?';
  const named = '[a-z](?:[A-Z]|\\d{1,3})?′?';
  const line = '(?:' + point + point + '|' + named + ')';
  const side = '(?:线段|边|弦)';
  const capture = pattern => '(' + pattern + ')';
  const p = capture(point), l = capture(line);
  const nameStart = '(?<![A-Za-z0-9_′])';
  const angle = '(?:∠|角)' + p + p + p;
  const relationStart = '(?:^|[,、:：]|使得?|满足|且|并|有|可得|作)';
  const relationEnd = '(?=$|[,、:：]|且|并|使|满足|则|由|故|所以|因此)';
  const negative = /假设|假如|如果|倘若|若|或|反例|错误|误以为|尝试|不满足|不在|不等|不与|不成立|不相切|不垂直|不一定|未必|否定|无法|不能|是否|不应|不要|不必|无需|并非|[?？]/;
  const equalAngles = [
    new RegExp(relationStart + angle + '=' + angle + relationEnd, 'g'),
    new RegExp(relationStart + angle + '(?:与|和)' + angle + '相等' + relationEnd, 'g')
  ];
  const sideMembership = [
    new RegExp(nameStart + p + '在' + side + p + p + '上' + relationEnd, 'g'),
    new RegExp(nameStart + p + '∈' + side + p + p + relationEnd, 'g'),
    new RegExp(nameStart + p + '(?:为|是)' + side + p + p + '上(?:的)?一点' + relationEnd, 'g'),
    new RegExp('在' + side + p + p + '上(?:取|选|标记)(?:点)?' + p + relationEnd, 'g')
  ];
  const lineMembership = [
    new RegExp(nameStart + p + '在直线' + l + '上' + relationEnd, 'g'),
    new RegExp(nameStart + p + '∈直线' + l + relationEnd, 'g'),
    new RegExp(nameStart + p + '(?:为|是)直线' + l + '上(?:的)?一点' + relationEnd, 'g'),
    new RegExp('在直线' + l + '上(?:取|选|标记)(?:点)?' + p + relationEnd, 'g')
  ];
  const triangle = '(?:△|三角形)' + p + p + p;
  const onEdge = '(?:边)?' + p + p + '(?:边)?上的?';
  const medians = [
    new RegExp(nameStart + p + p + '(?:是|为)' + triangle + '的(?:一条)?中线' + relationEnd, 'g'),
    new RegExp(triangle + '中,?(?:作|画|取)(?:出)?中线' + p + p + relationEnd, 'g'),
    new RegExp(triangle + '中,?' + p + p + '(?:是|为)(?:一条)?中线' + relationEnd, 'g'),
    new RegExp('(?:作|画)(?:出)?' + triangle + '的中线' + p + p + relationEnd, 'g'),
    new RegExp(triangle + '中,?' + p + p + '(?:是|为)' + onEdge + '中线' + relationEnd, 'g')
  ];
  // Paired bars denote length. Leave expressions with extra factors or terms alone.
  const equalSegments = [
    new RegExp(relationStart + p + p + '=' + p + p + relationEnd, 'g'),
    new RegExp(relationStart + '\\|' + p + p + '\\|=\\|' + p + p + '\\|' + relationEnd, 'g')
  ];
  const midpointDefinitions = [
    new RegExp(nameStart + p + '(?:为|是)(?:' + side + ')?' + p + p + '的?中点' + relationEnd, 'g'),
    new RegExp('(?:' + side + ')?' + nameStart + p + p + '的?中点(?:为|是|记为)(?:点)?' + p + relationEnd, 'g'),
    new RegExp('(?:取|作)(?:' + side + ')?' + p + p + '的?中点(?:为|记为)?(?:点)?' + p + relationEnd, 'g')
  ];
  const divider = '(?:垂直平分线|中垂线)';
  const baseSegment = '(?:'+side+')?'+p+p+'的?';
  const namedLine = '(?:直线)?'+capture(named);
  const declarationStart = '(?:^|[,、:：]|因此|所以|可得|可知|则|故|设|记)';
  const circleName = '([A-Za-zωΩΓγ](?:\\d{1,3})?′?)';
  const circum = triangle + '的?外接圆';
  const centerOfTriangle = triangle + '的?(?:外心|外接圆的?圆心)';
  const circleConstruction = new RegExp('(?:作|画)(?:出)?' + circum +
    '(?:,?(?:记为|称为|命名为))?(?:(?:圆|⊙)?' + circleName + ')?' +
    '(?:,?(?:其)?圆心(?:为|是|记为)?(?:点)?' + p + ')?' + relationEnd, 'g');
  const circleDefinitions = [
    new RegExp(declarationStart + '(?:圆|⊙)' + circleName + '(?:是|为)' + circum + relationEnd, 'g'),
    new RegExp(declarationStart + circum + '(?:记为|是|为)(?:圆|⊙)?' + circleName + relationEnd, 'g')
  ];
  const centerDefinitions = [
    new RegExp(declarationStart + '(?:点)?' + p + '(?:是|为)' + centerOfTriangle + relationEnd, 'g'),
    new RegExp(declarationStart + centerOfTriangle + '(?:记为|是|为)(?:点)?' + p + relationEnd, 'g')
  ];
  const chordBisectors = [
    new RegExp(declarationStart+baseSegment+divider+'(?:为|是|记为)'+namedLine+relationEnd,'g'),
    new RegExp(declarationStart+namedLine+'(?:是|为)'+baseSegment+divider+relationEnd,'g'),
    new RegExp('(?:作|画)(?:出)?'+baseSegment+divider+'(?:,?记为)?'+namedLine+relationEnd,'g')
  ];
  const normal = '(?:⊥|垂直于?)';
  const perpendicular = [
    new RegExp(relationStart + '(?:直线|线段)?' + p + p + normal + '(?:直线)?' + l + relationEnd, 'g'),
    new RegExp(relationStart + '(?:直线)?' + l + normal + '(?:直线|线段)?' + p + p + relationEnd, 'g')
  ];
  const curve = '(主曲线|圆锥曲线|椭圆|双曲线|抛物线|圆|曲线)' + p + '?';
  const touch = '(?:点)?' + p + '(?:点)?(?:处)?';
  const tangentLine = '(?:直线|切线)' + capture(named);
  const tangents = [
    new RegExp(tangentLine + ',?在' + touch + '与' + curve + '相切' + relationEnd, 'g'),
    new RegExp(tangentLine + ',?与' + curve + '相?切于' + touch + relationEnd, 'g'),
    new RegExp(tangentLine + ',?与' + curve + '在' + touch + '相切' + relationEnd, 'g'),
    new RegExp('在' + touch + '(?:作|画)' + tangentLine + ',?与' + curve + '相切' + relationEnd, 'g'),
    new RegExp(curve + '在' + touch + '的?切线(?:记为|为|是)?' + capture(named) + relationEnd, 'g')
  ];
  const curveTypes = {椭圆:'ellipse',双曲线:'hyperbola',抛物线:'parabola',圆:'circle'};

  function normalize(text) {
    const symbols = text.normalize('NFKC').replace(/\\ell(?![A-Za-z])/g,'l')
      .replace(/\\(?:triangle|Delta|bigtriangleup)(?![a-z])/g,'△')
      .replace(/\\(omega|Omega|gamma|Gamma)\b/g,(_,name)=>({omega:'ω',Omega:'Ω',gamma:'γ',Gamma:'Γ'})[name])
      .replace(/\\angle\b/g, '∠').replace(/\\in\b/g, '∈').replace(/\\perp\b/g, '⊥')
      .replace(/\^\s*\{\s*\\prime\s*\}|\^\s*\\prime\b|\^′|\\prime\b|['’]/g, '′')
      .replace(/⟂/g, '⊥')
      .replace(/\\(?:lvert|rvert|vert)\b/g, '|')
      .replace(/_(?:\{(\d+)\}|(\d+))/g, (_, braced, bare) => braced || bare)
      .replace(new RegExp('(?:('+side+')\\s*\\$?\\s*)?\\\\overline\\{\\s*('+point+')\\s*('+point+')\\s*\\}','g'),
        (_, label, a, b) => (label || '线段') + a + b);
    return (root.DongMathInput?.toPlain(symbols) ?? symbols).replace(/[$]/g, '');
  }

  function midpointRelations(clause) {
    if (/求证|请证|证明|判断|能否|是否|不(?:作|是|存在)|勿/.test(clause)) return [];
    const specs = [];
    const midpoint = (name, ends, vertex) => {
      if (new Set([name, ...ends]).size === 3)
        specs.push({op:'midpoint', point:name, ends, vertices:vertex ? [vertex] : []});
    };
    for (const [i, pattern] of midpointDefinitions.entries()) {
      for (const [, a, b, c] of clause.matchAll(pattern)) {
        if (i === 0) midpoint(a, [b, c]); else midpoint(c, [a, b]);
      }
    }
    for (const [i, pattern] of medians.entries()) {
      for (const match of clause.matchAll(pattern)) {
        const vertices = i === 0 ? match.slice(3) : match.slice(1, 4);
        const ends = i === 0 ? match.slice(1, 3) : match.slice(4, 6);
        const attached = ends.filter(name => vertices.includes(name));
        if (new Set(vertices).size !== 3 || attached.length !== 1) continue;
        const vertex = attached[0];
        const opposite = vertices.filter(name => name !== vertex);
        if (i === 4 && canonicalLine(opposite.join('')) !== canonicalLine(match[6] + match[7])) continue;
        midpoint(ends.find(name => name !== vertex), opposite, vertex);
      }
    }
    for (const [i, pattern] of sideMembership.entries()) {
      for (const match of clause.matchAll(pattern)) {
        const [name, first, last] = i === 3 ? [match[3], match[1], match[2]] : match.slice(1);
        const expected = [canonicalLine(first + name), canonicalLine(name + last)].sort();
        for (const equality of equalSegments) {
          for (const [, a, b, c, d] of clause.matchAll(equality)) {
            const actual = [canonicalLine(a + b), canonicalLine(c + d)].sort();
            if (actual[0] === expected[0] && actual[1] === expected[1]) midpoint(name, [first, last]);
          }
        }
      }
    }
    return specs;
  }

  function angleBisectors(clause) {
    const specs = [];
    for (const [i, pattern] of sideMembership.entries()) {
      for (const match of clause.matchAll(pattern)) {
        const [onSide, first, last] = i === 3 ? [match[3], match[1], match[2]] : match.slice(1);
        for (const equality of equalAngles) {
          for (const [, a, vertex, b, c, otherVertex, d] of clause.matchAll(equality)) {
            if (vertex !== otherVertex || new Set([vertex, onSide, first, last]).size !== 4) continue;
            const outerLeft = a === onSide ? b : b === onSide ? a : null;
            const outerRight = c === onSide ? d : d === onSide ? c : null;
            if (outerLeft === first && outerRight === last || outerLeft === last && outerRight === first) {
              specs.push({op:'angle_bisector', points:[first, vertex, last], point:onSide});
            }
          }
        }
      }
    }
    return specs;
  }

  function perpendicularBisectors(clause) {
    if (/求证|证明|判断|请证|能否|假定|假使|不妨设|当.+时|不是|不作|勿/.test(clause)) return [];
    const specs = [];
    for (const [i, rule] of chordBisectors.entries()) {
      for (const [, a, b, c] of clause.matchAll(rule)) {
        const [first, second, line] = i === 1 ? [b, c, a] : [a, b, c];
        if (first !== second) specs.push({op:'perp_bisector', ends:[first, second], line});
      }
    }
    return specs;
  }

  function canonicalLine(name) {
    const ends = name.match(new RegExp(point, 'g'));
    return ends?.length === 2 ? ends.sort().join('') : name;
  }

  function circumcircleRelations(clause) {
    if (/求证|请证|证明|判断|能否|假定|假使|不妨设|当.+时|不是|不作|勿|不存在|不可能/.test(clause)) return [];
    const specs = [];
    const record = (vertices, circle, center, includeCircle) => {
      if (new Set(vertices).size !== 3) return;
      if (includeCircle) specs.push({op:'circumcircle', vertices, circle:circle || null});
      if (center && !vertices.includes(center)) specs.push({op:'circle_center', vertices, point:center});
    };
    for (const match of clause.matchAll(circleConstruction)) record(match.slice(1,4),match[4],match[5],true);
    for (const [i,rule] of circleDefinitions.entries()) for (const match of clause.matchAll(rule))
      record(i === 0 ? match.slice(2,5) : match.slice(1,4),i === 0 ? match[1] : match[4],null,true);
    for (const [i,rule] of centerDefinitions.entries()) for (const match of clause.matchAll(rule))
      record(i === 0 ? match.slice(2,5) : match.slice(1,4),null,i === 0 ? match[1] : match[4],false);
    return specs;
  }

  function perpendicularFeet(clause) {
    const specs = [];
    for (const [i, pattern] of lineMembership.entries()) {
      for (const match of clause.matchAll(pattern)) {
        const [onLine, target] = i === 3 ? [match[2], match[1]] : match.slice(1);
        for (const [j, relation] of perpendicular.entries()) {
          for (const constraint of clause.matchAll(relation)) {
            const [a, b, normalTo] = j === 1 ? [constraint[2], constraint[3], constraint[1]] : constraint.slice(1);
            const from = a === onLine ? b : b === onLine ? a : null;
            if (from && from !== onLine && canonicalLine(normalTo) === canonicalLine(target)) {
              specs.push({op:'foot', point:onLine, from, line:target});
            }
          }
        }
      }
    }
    return specs;
  }

  function tangentContacts(clause) {
    const specs = [];
    for (const [i, pattern] of tangents.entries()) {
      for (const [, a, b, c, d] of clause.matchAll(pattern)) {
        const [name, at, curveName, conic] =
          i === 0 ? [a, b, c, d] : i === 3 ? [b, a, c, d] : i === 4 ? [d, c, a, b] : [a, d, b, c];
        if (curveName === '主曲线' ? conic : !conic) continue;
        specs.push({op:'tangent', point:at, line:name, conic:conic || null, curveType:curveTypes[curveName] || null});
      }
    }
    return specs;
  }

  function collect(texts) {
    const results = new Map();
    const conflicts = new Set();
    for (const text of texts) {
      if (typeof text !== 'string' || text.length > 12000) continue;
      for (const line of normalize(text).split(/[。；;!\n]/).slice(0,120)) {
        const clause = line.replace(/[ \t\r]/g, '');
        if (clause.length > 1200 || negative.test(clause)) continue;
        for (const spec of [...midpointRelations(clause), ...angleBisectors(clause), ...perpendicularBisectors(clause), ...circumcircleRelations(clause), ...perpendicularFeet(clause), ...tangentContacts(clause)]) {
          const triangleKey = (spec.op === 'circumcircle' || spec.op === 'circle_center') && JSON.stringify([...spec.vertices].sort());
          const key = spec.op === 'circumcircle' ? 'circle:' + (spec.circle || triangleKey) :
            (spec.op === 'tangent' || spec.op === 'perp_bisector') ? 'line:' + spec.line : 'point:' + spec.point;
          const signature = spec.op === 'angle_bisector'
            ? JSON.stringify([spec.op, spec.points[1], [spec.points[0], spec.points[2]].sort()])
            : spec.op === 'foot' ? JSON.stringify([spec.op, spec.from, canonicalLine(spec.line)])
            : triangleKey ? spec.op + triangleKey
            : spec.ends ? JSON.stringify([spec.op, [...spec.ends].sort()]) : JSON.stringify(spec);
          const previous = results.get(key);
          if (previous && previous.signature !== signature) conflicts.add(key);
          if (!previous) results.set(key, {spec, signature});
          else if (previous.signature === signature && spec.op === 'midpoint')
            previous.spec.vertices = [...new Set([...previous.spec.vertices, ...spec.vertices])];
        }
      }
    }
    return {
      specs:[...results].filter(([key]) => !conflicts.has(key)).map(([, item]) => item.spec),
      conflicts:[...conflicts].map(key=>({kind:key.split(':')[0],label:key.split(':')[1]}))
    };
  }

  root.DongAnswerRelations = Object.freeze({parse:text=>collect([text]).specs,collect});
})(typeof window === 'object' ? window : globalThis);
