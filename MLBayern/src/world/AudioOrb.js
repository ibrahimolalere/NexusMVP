import * as THREE from 'three';

export class AudioOrb {
    constructor(config, assetManager) {
        this.config = config;
        this.assetManager = assetManager;
        this.group = new THREE.Group();
        this.audio = null;
        this.mesh = null;
        this.ring = null;
        this.canvas = null;
        this.ctx = null;
        this.time = Math.random() * 10;
        this.isPlaying = false;
        this.analyzer = null;

        this.size = 2.4;

        this.build();
    }

    async build() {
        this.group.position.set(this.config.position.x, this.config.position.y + 1.8, this.config.position.z);

        // 1. Create the liquid texture canvas
        this.canvas = document.createElement('canvas');
        this.canvas.width = 512;
        this.canvas.height = 512;
        this.ctx = this.canvas.getContext('2d');

        const texture = new THREE.CanvasTexture(this.canvas);

        // 2. Main Orb Mesh
        const geometry = new THREE.PlaneGeometry(this.size, this.size);
        const material = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide
        });
        this.mesh = new THREE.Mesh(geometry, material);
        this.group.add(this.mesh);

        // 3. Glowing Outer Ring
        const ringGeo = new THREE.RingGeometry(this.size * 0.48, this.size * 0.52, 64);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x3b82f6,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide
        });
        this.ring = new THREE.Mesh(ringGeo, ringMat);
        this.group.add(this.ring);

        // 4. Interaction data
        this.mesh.userData.interaction = {
            id: this.config.id,
            boothId: this.config.id,
            type: 'audio',
            audioSrc: this.config.content?.src,
            label: this.config.label
        };

        // 5. Setup Audio if provided
        if (this.config.content?.src) {
            this.audio = new Audio(this.config.content.src);
            this.audio.loop = true;
        }
    }

    play() {
        if (this.audio && !this.isPlaying) {
            this.audio.play().catch(e => console.error("Audio blocked", e));
            this.isPlaying = true;
        }
    }

    stop() {
        if (this.audio && this.isPlaying) {
            this.audio.pause();
            this.isPlaying = false;
        }
    }

    update(delta) {
        this.time += delta;

        if (this.ctx) {
            this.#drawLiquid(delta);
            this.mesh.material.map.needsUpdate = true;
        }

        if (this.ring) {
            const pulse = 1 + Math.sin(this.time * 2) * 0.05;
            this.ring.scale.setScalar(pulse);
            this.ring.material.opacity = 0.5 + Math.sin(this.time * 4) * 0.2;
        }

        // Floating motion
        this.group.position.y = this.config.position.y + 1.8 + Math.sin(this.time * 0.8) * 0.1;
    }

    #drawLiquid(delta) {
        const ctx = this.ctx;
        const w = 512;
        const h = 512;

        ctx.clearRect(0, 0, w, h);

        // Outer glow circle
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 240, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
        ctx.lineWidth = 10;
        ctx.stroke();

        // Clip to circle
        ctx.save();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 230, 0, Math.PI * 2);
        ctx.clip();

        // Draw wavy liquid
        const fillPercent = this.isPlaying ? 0.6 : 0.4;
        const level = h * (1 - fillPercent);
        const speed = this.isPlaying ? 4 : 1.5;

        // Primary Wave
        ctx.fillStyle = 'rgba(30, 58, 138, 0.8)';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 10) {
            const y = level + Math.sin((x * 0.01) + (this.time * speed)) * 20;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.fill();

        // Secondary Wave (overlapping)
        ctx.fillStyle = 'rgba(59, 130, 246, 0.6)';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 10) {
            const y = level + Math.cos((x * 0.015) + (this.time * speed * 1.2)) * 15;
            ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.fill();

        // Bright surface highlight
        ctx.strokeStyle = 'rgba(191, 219, 254, 0.9)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 5) {
            const y = level + Math.sin((x * 0.01) + (this.time * speed)) * 20;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.restore();

        // Internal labels
        ctx.fillStyle = 'white';
        ctx.font = 'bold 36px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('AUDIO', w / 2, h / 2 - 40);
        ctx.font = '400 24px Arial';
        ctx.fillText(this.isPlaying ? 'PLAYING' : 'WALK CLOSER', w / 2, h / 2 + 20);
    }
}
