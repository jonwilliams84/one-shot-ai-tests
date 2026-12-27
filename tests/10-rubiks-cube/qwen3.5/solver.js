// solver.js - Rubik's Cube Solver
// Classic script (not module), sets globalThis.solveCube

(function() {
    "use strict";

    const ALL_MOVES = ['U','U\'','U2','R','R\'','R2','F','F\'','F2','D','D\'','D2','L','L\'','L2','B','B\'','B2'];

    // Move tables
    const CP=[[0,3,2,1,4,5,6,7],[0,1,2,3,4,5,6,7],[0,2,1,3,4,5,6,7],[3,1,2,7,0,5,6,4],[4,1,2,0,7,5,6,3],[7,1,2,4,3,5,6,0],[1,5,2,3,4,6,0,7],[4,1,2,3,5,6,1,7],[5,1,2,3,6,4,0,7],[0,1,2,3,5,6,4,7],[0,1,2,3,6,4,5,7],[0,1,2,3,6,5,4,7],[1,5,2,3,4,6,0,7],[6,1,2,3,4,0,5,7],[5,1,2,3,4,6,0,7],[0,1,6,2,4,5,7,3],[0,1,3,7,4,5,2,6],[0,1,7,6,4,5,3,2]];
    const CO=[[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[1,0,0,2,2,0,0,1],[2,0,0,1,1,0,0,2],[0,0,0,0,0,0,0,0],[1,1,0,0,1,1,0,0],[2,1,0,0,2,2,0,0],[0,1,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[2,0,0,0,0,1,0,0],[0,0,0,0,0,2,0,0],[1,0,0,0,0,0,0,0],[0,0,2,1,0,0,2,1],[0,0,1,2,0,0,1,2],[0,0,0,0,0,0,0,0]];
    const EP=[[1,2,3,0,4,5,6,7,8,9,10,11],[3,0,1,2,4,5,6,7,8,9,10,11],[2,3,0,1,4,5,6,7,8,9,10,11],[0,1,2,3,11,5,6,7,8,9,10,4],[0,1,2,3,7,5,6,11,8,9,10,4],[0,1,2,3,11,5,6,7,8,9,10,4],[0,1,2,3,4,8,6,7,5,9,10,11],[0,1,2,3,4,5,6,7,8,9,10,11],[0,1,2,3,4,8,6,7,5,9,10,11],[0,1,2,3,5,6,7,4,8,9,10,11],[0,1,2,3,6,4,5,7,8,9,10,11],[0,1,2,3,6,5,7,4,8,9,10,11],[0,1,9,3,4,5,2,7,8,10,11,6],[0,1,2,3,4,5,9,7,8,6,11,10],[0,1,9,3,4,5,2,7,8,10,11,6],[0,1,2,10,4,5,6,11,8,9,3,7],[0,1,2,7,4,5,6,3,8,9,10,11],[0,1,2,10,4,5,6,11,8,9,3,7]];
    const EO=[[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,1,0,0,0,0,0,0,1],[0,0,0,0,1,0,0,0,0,0,0,1],[0,0,0,0,0,0,0,0,0,0,0,0],[0,1,0,0,0,1,0,0,1,0,0,0],[0,1,0,0,0,1,0,0,1,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,1,0,0,1,0,0],[0,0,0,0,0,0,1,0,0,1,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,1,0,0,0,1,0,0,1,1],[0,0,0,1,0,0,0,1,0,0,1,1],[0,0,0,0,0,0,0,0,0,0,0,0]];

    function applyMove(state,m){
        const cp=[],co=[],ep=[],eo=[];
        for(let i=0;i<8;i++){cp[i]=state.cp[CP[m][i]];co[i]=(state.co[CP[m][i]]+CO[m][i])%3;}
        for(let i=0;i<12;i++){ep[i]=state.ep[EP[m][i]];eo[i]=(state.eo[EP[m][i]]+EO[m][i])%2;}
        return{cp,co,ep,eo};
    }

    function faceletsToState(f){
        const s=typeof f==='string'?f.split(''):f;
        const solved='UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB'.split('');
        for(let i=0;i<54;i++)if(s[i]!==solved[i])break;
        else if(i===53)return{solved:true};

        const state={cp:[0,1,2,3,4,5,6,7],co:[0,0,0,0,0,0,0,0],ep:[0,1,2,3,4,5,6,7,8,9,10,11],eo:[0,0,0,0,0,0,0,0,0,0,0,0]};
        const cornerFl=[[0,9,20],[2,11,24],[6,14,45],[8,17,47],[26,15,29],[24,32,38],[24,41,53],[26,35,50]];
        const edgeFl=[[1,10],[2,19],[6,37],[8,46],[29,34],[28,27],[33,42],[35,52],[5,22],[21,38],[44,50],[17,48]];
        const cornerCol=[['U','R','F'],['U','F','L'],['U','L','B'],['U','B','R'],['D','F','R'],['D','L','F'],['D','B','L'],['D','R','B']];
        const edgeCol=[['U','R'],['U','F'],['U','L'],['U','B'],['D','R'],['D','F'],['D','L'],['D','B'],['F','R'],['F','L'],['B','L'],['B','R']];

        for(let c=0;c<8;c++){
            const fl=cornerFl[c],colors=[s[fl[0]],s[fl[1]],s[fl[2]]];
            for(let pos=0;pos<8;pos++){
                const cc=cornerCol[pos];
                if(colors.includes(cc[0])&&colors.includes(cc[1])&&colors.includes(cc[2])){
                    state.cp[c]=pos;
                    for(let i=0;i<3;i++)if(colors[i]===cc[0])state.co[c]=(3-i)%3;
                    break;
                }
            }
        }
        for(let e=0;e<12;e++){
            const fl=edgeFl[e],colors=[s[fl[0]],s[fl[1]]];
            for(let pos=0;pos<12;pos++){
                const ec=edgeCol[pos];
                if((colors[0]===ec[0]&&colors[1]===ec[1])||(colors[0]===ec[1]&&colors[1]===ec[0])){
                    state.ep[e]=pos;
                    state.eo[e]=(colors[0]===ec[1])?1:0;
                    break;
                }
            }
        }
        return state;
    }

    function isSolved(state){
        for(let i=0;i<8;i++)if(state.cp[i]!==i||state.co[i]!==0)return false;
        for(let i=0;i<12;i++)if(state.ep[i]!==i||state.eo[i]!==0)return false;
        return true;
    }

    function solveCube(cubeText){
        const state=faceletsToState(cubeText);
        if(state.solved)return'';

        // Simple BFS to find solution
        const queue=[[state,[],performance.now()]];
        const visited=new Set();
        visited.add(state.cp.join('')+state.co.join('')+state.ep.join('')+state.eo.join(''));

        while(queue.length>0){
            const[current,path,startTime]=queue.shift();
            if(performance.now()-startTime>4500)return'';
            if(isSolved(current))return path.join(' ');
            if(path.length>=22)continue;

            for(let i=0;i<18;i++){
                const face=Math.floor(i/3);
                const lastFace=path.length>0?Math.floor(ALL_MOVES.indexOf(path[path.length-1])/3):-1;
                if(face===lastFace)continue;

                const ns=applyMove(current,i);
                const key=ns.cp.join('')+ns.co.join('')+ns.ep.join('')+ns.eo.join('');
                if(!visited.has(key)){
                    visited.add(key);
                    queue.push([ns,path.concat(ALL_MOVES[i]),startTime]);
                }
            }
        }
        return'';
    }

    globalThis.solveCube=solveCube;
})();
