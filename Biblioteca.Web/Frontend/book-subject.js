export class BookSubject {
    constructor({object,bindings,materials,dimensions,rig,release,metadata}) {
        Object.assign(this,{object,bindings,surfaces:materials,dimensions,rig,release,metadata});
    }
    appearance(finish,rotation) {
        for(const material of this.bindings) {
            material.color.copy(finish.color);material.metalness=finish.metal;material.roughness=finish.roughness;
        }
        for(const material of this.surfaces) material.envMapRotation?.set(0,rotation,0);
    }
    articulate(state) {this.rig.update(state.cover,state.leaf);}
    pose({y,pitch,yaw,roll}) {
        this.object.position.set(0,y,0);this.object.rotation.set(pitch,yaw,roll);this.object.scale.setScalar(1);
    }
    dispose(){this.release();}
}
