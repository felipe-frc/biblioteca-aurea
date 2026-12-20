import * as T from 'three';

export function collectionMaterial(record,texture,art,roughness,urgent=false){
    const {mapas,parametros_pbr:p}=record;
    const m=new T.MeshStandardMaterial({
        map:art||mapas.albedo ? texture(art||mapas.albedo.caminho,true,urgent) : null,
        normalMap:texture(mapas.normal.caminho,false,urgent),
        normalScale:new T.Vector2().setScalar(p.normalScale*(art ? .35 : 1)),
        roughnessMap:texture(mapas.roughness.caminho,false,urgent),
        roughness:roughness??1
    });
    return m;
}

export function collectionBook({texturas:a,metadados_renderizacao:m,encadernacao},material,cube,urgent=false,backCover=true){
    const g=new T.Group(),w=m.largura_cm,h=m.altura_cm,d=m.espessura_cm;
    const t=m.geometria.espessura_capa_cm??m.geometria.espessura_placa_cm,lip=m.geometria.projecao_capa_cm;
    const cover=/tecido/i.test(encadernacao)?'tecido-encadernacao':
        /soft touch/i.test(encadernacao)?'superficie-acetinada':
        /laminação brilhante/i.test(encadernacao)?'capa-papel-laminado':m.material_capa_id;
    const board=material(m.material_detalhe_id,null,undefined,urgent),edge=material(m.material_bordas_id,null,undefined,urgent),paper=material(m.material_miolo_id,null,undefined,urgent);
    function block(x,y,z,width,height,depth,finish){
        const mesh=new T.Mesh(cube,finish);
        mesh.scale.set(width,height,depth);mesh.position.set(x,y,z);g.add(mesh);
    }
    block(0,0,0,w-2*lip,h-2*lip,d-2*t,[edge,paper,edge,edge,paper,paper]);
    for(const sign of [-1,1]){
        const faces=[board,board,board,board,paper,paper];
        faces[sign>0?4:5]=sign>0||backCover?material(cover,sign>0?a.front_webp:a.back_webp,m.parametros_pbr.roughness,urgent):paper;
        block(0,0,sign*(d-t)/2,w,h,t,faces);
    }
    block(-w/2,0,0,t,h,d,[board,material(cover,a.spine_webp,undefined,urgent),board,board,board,board]);
    g.visible=false;
    return g;
}
