import * as THREE from 'three';

export class FloatingCard {
    constructor(config, assetManager) {
        this.config = config;
        this.assetManager = assetManager;
        this.group = new THREE.Group();
        this.mesh = null;
        this.glow = null;
        this.time = Math.random() * Math.PI * 2;

        this.width = config.dimensions?.width || 3.2;
        this.height = config.dimensions?.height || 3.4;

        this.build();
    }

    async build() {
        this.group.position.set(this.config.position.x, this.config.position.y + 1.8, this.config.position.z);
        this.group.rotation.y = this.config.rotation?.y || 0;

        const geometry = new THREE.PlaneGeometry(this.width, this.height);

        // Ultra-HD Canvas layout (2048x2048) for maximum clarity
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 2048;
        const ctx = canvas.getContext('2d');

        this.#drawCardFrame(ctx, canvas.width, canvas.height);

        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 16;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;

        const material = new THREE.MeshPhysicalMaterial({
            map: texture,
            transparent: true,
            opacity: 1.0,
            roughness: 0.05,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.02,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.08, // Increased for "bold" look
            side: THREE.DoubleSide
        });

        this.mesh = new THREE.Mesh(geometry, material);
        this.group.add(this.mesh);

        // Back Plate (Brighter white)
        const backPlate = new THREE.Mesh(
            new THREE.PlaneGeometry(this.width, this.height),
            new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                transparent: false,
                roughness: 0.1,
                side: THREE.BackSide
            })
        );
        backPlate.position.z = -0.01;
        this.group.add(backPlate);

        // Subdued glow
        const glowGeo = new THREE.PlaneGeometry(this.width * 1.4, this.height * 1.4);
        const glowMat = new THREE.MeshBasicMaterial({
            color: this.config.style?.accentColor || 0xffffff,
            transparent: true,
            opacity: 0.15,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            map: this.#createGlowTexture()
        });
        this.glow = new THREE.Mesh(glowGeo, glowMat);
        this.glow.position.z = -0.15;
        this.group.add(this.glow);

        // Interaction metadata
        this.mesh.userData.interaction = {
            id: this.config.id,
            boothId: this.config.id,
            label: this.config.label,
            content: this.config.content,
            metadata: this.config.metadata,
            type: 'article'
        };

        // Load content image
        if (this.config.media?.image?.url) {
            try {
                const imgTexture = await this.assetManager.loadTexture(this.config.media.image.url);
                this.#updateCardWithImage(canvas, ctx, imgTexture.image);
            } catch (e) {
                console.error('Failed to load card image', e);
            }
        }
    }

    #drawCardFrame(ctx, w, h) {
        ctx.clearRect(0, 0, w, h);

        // 1. High-Contrast White Base
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, 120);
        ctx.fill();

        // 2. Header Avatar / Icon
        ctx.fillStyle = '#f3f4f6';
        ctx.beginPath();
        ctx.arc(160, 160, 60, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#000000';
        ctx.font = '900 64px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.config.label?.charAt(0) || 'N', 160, 184);

        // 3. Header Label (Bolder)
        ctx.textAlign = 'left';
        ctx.fillStyle = '#111827';
        ctx.font = '900 68px Inter, system-ui, sans-serif';
        ctx.fillText(this.config.label?.toUpperCase() || 'NEXUS CONTENT', 260, 184);

        // 4. Accent Badge
        const pillX = w - 360;
        ctx.fillStyle = this.config.style?.accentColor || '#3b82f6';
        ctx.beginPath();
        ctx.roundRect(pillX, 110, 240, 100, 50);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 48px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STORY', pillX + 120, 175);
        ctx.textAlign = 'left';

        // 5. Main Image Container (Placeholder color)
        ctx.fillStyle = '#f9fafb';
        ctx.beginPath();
        ctx.roundRect(80, 280, w - 160, 1400, 80);
        ctx.fill();

        // 6. Title (Ultra Bold & Larger)
        ctx.fillStyle = '#000000';
        ctx.font = '900 110px Inter, system-ui, sans-serif';
        const title = this.config.content?.title || this.config.label || '';
        this.#wrapText(ctx, title, 100, 1860, w - 200, 130);
    }

    #updateCardWithImage(canvas, ctx, img) {
        const w = canvas.width;
        const h = canvas.height;
        const imgX = 80;
        const imgY = 280;
        const imgW = w - 160;
        const imgH = 1400;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(imgX, imgY, imgW, imgH, 80);
        ctx.clip();

        const imgAspect = img.width / img.height;
        const targetAspect = imgW / imgH;
        let dw, dh, dx, dy;
        if (imgAspect > targetAspect) {
            dh = imgH;
            dw = imgH * imgAspect;
            dx = imgX + (imgW - dw) / 2;
            dy = imgY;
        } else {
            dw = imgW;
            dh = imgW / imgAspect;
            dx = imgX;
            dy = imgY + (imgH - dh) / 2;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();

        this.mesh.material.map.needsUpdate = true;
    }

    #wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        const words = text.split(' ');
        let line = '';
        for (let n = 0; n < words.length; n++) {
            let testLine = line + words[n] + ' ';
            let metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && n > 0) {
                ctx.fillText(line, x, y);
                line = words[n] + ' ';
                y += lineHeight;
            } else {
                line = testLine;
            }
        }
        ctx.fillText(line, x, y);
    }

    #createGlowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.5, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(canvas);
    }

    update(delta) {
        this.time += delta;

        if (this.mesh) {
            const bob = Math.sin(this.time * 0.7) * 0.12 + Math.sin(this.time * 1.3) * 0.04;
            this.mesh.position.y = bob;
            this.mesh.rotation.z = Math.sin(this.time * 0.4) * 0.015;
            this.mesh.rotation.y = Math.cos(this.time * 0.3) * 0.01;

            const breathe = 1 + Math.sin(this.time * 0.5) * 0.005;
            this.mesh.scale.setScalar(breathe);
        }

        if (this.glow) {
            this.glow.material.opacity = 0.1 + Math.sin(this.time * 1.5) * 0.05;
            const glowScale = 1 + Math.sin(this.time * 0.8) * 0.02;
            this.glow.scale.setScalar(glowScale);
        }
    }
}
