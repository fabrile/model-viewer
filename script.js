const modelViewer = document.querySelector("#frame-viewer");
const uploadZone = document.querySelector("#upload-zone");
const photoInput = document.querySelector("#photo-input");
const statusBox = document.querySelector("#status-box");

// Handle click on upload zone
uploadZone.addEventListener("click", () => photoInput.click());

// Handle drag and drop
uploadZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadZone.classList.add("drag-over");
});

uploadZone.addEventListener("dragleave", () => {
  uploadZone.classList.remove("drag-over");
});

uploadZone.addEventListener("drop", (e) => {
  e.preventDefault();
  uploadZone.classList.remove("drag-over");
  const files = e.dataTransfer.files;
  if (files.length) handleFile(files[0]);
});

// Handle file input change
photoInput.addEventListener("change", (e) => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

async function handleFile(file) {
  if (!file.type.startsWith('image/')) {
    updateStatus('Error: Por favor selecciona una imagen válida.', 'error');
    return;
  }

  updateStatus(`Procesando: ${file.name}...`);
  
  const url = URL.createObjectURL(file);
  
  try {
    // Get image dimensions to handle aspect ratio
    const img = new Image();
    img.src = url;
    await new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('No se pudo cargar la imagen para calcular dimensiones.'));
    });

    // Calculate aspect ratio
    const aspectRatio = img.width / img.height;
    console.log(`Imagen detectada: ${img.width}x${img.height} (Ratio: ${aspectRatio.toFixed(2)})`);

    // Update model scale based on aspect ratio
    // We keep height constant (1) and adjust width (X scale)
    // Or keep width constant and adjust height (Y scale)
    // Here we'll normalize so the longest dimension is 1
    if (aspectRatio >= 1) {
        // Landscape
        modelViewer.scale = `${aspectRatio} 1 0.05`;
    } else {
        // Portrait
        modelViewer.scale = `1 ${1 / aspectRatio} 0.05`;
    }

    await applyTexture(url);
    updateStatus('¡Imagen aplicada con éxito! El modelo ahora respeta la relación de aspecto.');
  } catch (error) {
    console.error(error);
    updateStatus('Error al procesar la imagen.', 'error');
  }
}

async function applyTexture(url) {
  // Wait for the model to be loaded
  if (!modelViewer.loaded) {
    console.log('Esperando a que el modelo cargue...');
    await new Promise(resolve => modelViewer.addEventListener('load', resolve, { once: true }));
  }

  const materials = modelViewer.model.materials;
  console.log('Materiales disponibles:', materials.map(m => m.name));

  const texture = await modelViewer.createTexture(url);
  
  // For the standard BoxTextured model, the material is usually called 'Texture' or similar
  // We'll try to apply it to all materials to be absolutely sure it appears
  let appliedCount = 0;
  
  for (const material of materials) {
    try {
      if (material.pbrMetallicRoughness.baseColorTexture) {
        console.log(`Aplicando textura a: ${material.name}`);
        material.pbrMetallicRoughness.baseColorTexture.setTexture(texture);
        appliedCount++;
      } else {
        console.warn(`El material ${material.name} no tiene un slot de textura base.`);
      }
    } catch (e) {
      console.error(`Error al aplicar a ${material.name}:`, e);
    }
  }

  if (appliedCount === 0 && materials.length > 0) {
    // If no material had a texture slot, we try creating a default mapping if possible
    // Note: This is a fallback and might not work on all models
    try {
        console.log('Intentando aplicación forzada al primer material...');
        materials[0].pbrMetallicRoughness.baseColorTexture.setTexture(texture);
        appliedCount++;
    } catch(e) {
        console.error('Fallo la aplicación forzada:', e);
    }
  }

  if (appliedCount === 0) {
    throw new Error('No se pudo encontrar un material compatible con texturas en el modelo.');
  }
}

function updateStatus(message, type = "info") {
  statusBox.textContent = message;
  statusBox.style.color = type === "error" ? "#ef4444" : "#94a3b8";
}

// Progress bar logic
modelViewer.addEventListener("progress", (event) => {
  const progressBar = document.querySelector(".progress-bar");
  const updatingBar = document.querySelector(".update-bar");
  updatingBar.style.width = `${event.detail.totalProgress * 100}%`;
  if (event.detail.totalProgress === 1) {
    progressBar.classList.add("hide");
  } else {
    progressBar.classList.remove("hide");
  }
});
