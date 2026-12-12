export class BookSubject {
    constructor({object,materials,dimensions,rig,release,metadata}) {
        Object.assign(this,{object,surfaces:materials,dimensions,rig,release,metadata});
    }
    articulate(state) {this.rig.update(state.cover,state.leaf);}
    pose({y,pitch,yaw,roll}) {
        this.object.position.set(0,y,0);this.object.rotation.set(pitch,yaw,roll);this.object.scale.setScalar(1);
    }
    dispose(){this.release();}
}
