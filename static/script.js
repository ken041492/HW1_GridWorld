document.addEventListener('DOMContentLoaded', () => {
    const gridSizeInput = document.getElementById('grid-size');
    const rGoalInput = document.getElementById('r-goal');
    const rObsInput = document.getElementById('r-obs');
    const rStepInput = document.getElementById('r-step');
    const gammaInput = document.getElementById('gamma');

    const valGridSize = document.getElementById('val-grid-size');
    const valRGoal = document.getElementById('val-r-goal');
    const valRObs = document.getElementById('val-r-obs');
    const valRStep = document.getElementById('val-r-step');
    const valGamma = document.getElementById('val-gamma');

    const generateBtn = document.getElementById('generate-btn');
    const calculateBtn = document.getElementById('calculate-btn');
    const resetBtn = document.getElementById('reset-btn');
    const newRunBtn = document.getElementById('new-run-btn');
    
    // UI components
    const gridContainer = document.getElementById('grid-container');
    const instructions = document.getElementById('instructions');
    const interactiveSection = document.getElementById('interactive-section');
    const resultSection = document.getElementById('result-section');
    
    // Result UI components
    const valGrid = document.getElementById('value-grid');
    const polGrid = document.getElementById('policy-grid');
    const valYAxis = document.getElementById('value-y-axis');
    const valXAxis = document.getElementById('value-x-axis');
    const polYAxis = document.getElementById('policy-y-axis');
    const polXAxis = document.getElementById('policy-x-axis');

    // Bind slider values to text displays
    const bindSlider = (input, disp) => {
        input.addEventListener('input', () => { disp.textContent = input.value; });
    };
    bindSlider(gridSizeInput, valGridSize);
    bindSlider(rGoalInput, valRGoal);
    bindSlider(rObsInput, valRObs);
    bindSlider(rStepInput, valRStep);
    bindSlider(gammaInput, valGamma);

    let n = 5;
    let state = 'SELECT_START'; // SELECT_START, SELECT_END, SELECT_OBSTACLES, DONE
    let startPoint = null;
    let endPoint = null;
    let obstacles = [];
    let interactiveCells = [];

    const getInteractiveCell = (x, y) => document.querySelector(`#grid-container .cell[data-x="${x}"][data-y="${y}"]`);

    const resetSelection = () => {
        state = 'SELECT_START';
        startPoint = null;
        endPoint = null;
        obstacles = [];
        calculateBtn.disabled = true;
        updateInstructions();
    };

    const updateInstructions = () => {
        if (state === 'SELECT_START') {
            instructions.innerHTML = 'Step 1: Click a cell to set the <strong>Start Point (Green)</strong>.';
        } else if (state === 'SELECT_END') {
            instructions.innerHTML = 'Step 2: Click a cell to set the <strong>End Point (Red)</strong>.';
        } else if (state === 'SELECT_OBSTACLES') {
            instructions.innerHTML = `Step 3: Click cells to set <strong>Obstacles (Grey)</strong>. Click "Calculate" when ready.`;
        } else if (state === 'DONE') {
            instructions.innerHTML = 'Calculation Complete. Displaying <strong>Value Matrix</strong> and <strong>Policy Matrix</strong>.';
        }
    };

    const generateGrid = () => {
        n = parseInt(gridSizeInput.value);
        if (n < 3 || n > 15) {
            alert("Please enter a grid size between 3 and 15.");
            return;
        }

        gridContainer.innerHTML = '';
        gridContainer.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
        interactiveCells = [];

        // Render top-down in DOM
        for (let r = 0; r < n; r++) {
            let y = n - 1 - r; // y=0 is at the bottom
            let row = [];
            for (let c = 0; c < n; c++) {
                let x = c;     // x=0 is at the left
                const cell = document.createElement('div');
                cell.classList.add('cell');
                cell.dataset.x = x;
                cell.dataset.y = y;
                cell.textContent = (r * n + c + 1).toString(); // 從左到右，上到下編號
                cell.style.fontSize = "1.2rem";
                cell.style.fontWeight = "600";
                
                cell.addEventListener('click', () => handleCellClick(x, y));
                gridContainer.appendChild(cell);
                row.push(cell);
            }
            // we don't strictly need interactiveCells structured nicely if we use document.querySelector
            interactiveCells.push(row); 
        }
        
        interactiveSection.style.display = 'block';
        resultSection.style.display = 'none';
        resetSelection();
    };

    const handleCellClick = (x, y) => {
        if (state === 'DONE') return;

        const cell = getInteractiveCell(x, y);

        if (cell.classList.contains('start') || cell.classList.contains('end') || cell.classList.contains('obstacle')) {
            return; // Ignore already selected cells
        }

        if (state === 'SELECT_START') {
            cell.classList.add('start');
            startPoint = { x, y };
            state = 'SELECT_END';
            updateInstructions();
        } else if (state === 'SELECT_END') {
            cell.classList.add('end');
            endPoint = { x, y };
            state = 'SELECT_OBSTACLES';
            calculateBtn.disabled = false; // We can calculate now
            updateInstructions();
        } else if (state === 'SELECT_OBSTACLES') {
            cell.classList.add('obstacle');
            obstacles.push({ x, y });
        }
    };

    const calculateValues = async () => {
        if (!startPoint || !endPoint) return;

        calculateBtn.disabled = true;
        calculateBtn.innerHTML = 'Calculating...';

        try {
            const response = await fetch('/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    n: n,
                    start: startPoint,
                    end: endPoint,
                    obstacles: obstacles,
                    r_goal: parseFloat(rGoalInput.value),
                    r_obs: parseFloat(rObsInput.value),
                    r_step: parseFloat(rStepInput.value),
                    gamma: parseFloat(gammaInput.value)
                })
            });

            const data = await response.json();
            
            displayResults(data.V, data.pi, data.optimal_path || []);
            
            interactiveSection.style.display = 'none';
            resultSection.style.display = 'block';
            state = 'DONE';
            updateInstructions();
        } catch (error) {
            console.error('Error fetching calculation:', error);
            alert('An error occurred during calculation.');
        } finally {
            calculateBtn.disabled = false;
            calculateBtn.innerHTML = 'Calculate V(s) & \u03C0(s)';
        }
    };

    const displayResults = (V, pi, optimalPath) => {
        buildResultGrid(valGrid, n);
        buildResultGrid(polGrid, n);
        
        buildAxes(valXAxis, valYAxis, n);
        buildAxes(polXAxis, polYAxis, n);

        let pathSet = new Set(optimalPath.map(p => `${p.x},${p.y}`));

        for (let y = 0; y < n; y++) {
            for (let x = 0; x < n; x++) {
                const valCell = document.querySelector(`#value-grid .cell[data-x="${x}"][data-y="${y}"]`);
                const polCell = document.querySelector(`#policy-grid .cell[data-x="${x}"][data-y="${y}"]`);

                const isObstacle = obstacles.some(obs => obs.x === x && obs.y === y);
                const isStart = (startPoint.x === x && startPoint.y === y);
                const isEnd = (endPoint.x === x && endPoint.y === y);
                const isPath = pathSet.has(`${x},${y}`);

                if (isObstacle) {
                    valCell.classList.add('obstacle');
                    polCell.classList.add('obstacle');
                    continue; 
                }
                
                if (isEnd) {
                    valCell.classList.add('end');
                    polCell.classList.add('end');
                }

                if (isPath && !isObstacle && !isEnd) {
                    valCell.classList.add('path-cell');
                    polCell.classList.add('path-cell');
                }

                // Append Value text (V)
                const valDiv = document.createElement('div');
                valDiv.classList.add('cell-value');
                valDiv.textContent = V[y][x].toFixed(2);
                valCell.appendChild(valDiv);

                // Append Policy text (Arrows)
                if (isEnd) {
                    const polDiv = document.createElement('div');
                    polDiv.classList.add('cell-policy', 'solid-arrow'); // Use solid class for opacity 1
                    polDiv.innerHTML = '<span style="font-size: 1.2rem;">★</span>';
                    polCell.appendChild(polDiv);
                } else if (isStart) {
                    const titleDiv = document.createElement('div');
                    titleDiv.textContent = "START";
                    titleDiv.style.fontSize = "0.55rem";
                    titleDiv.style.fontWeight = "bold";
                    
                    const polDiv = document.createElement('div');
                    polDiv.classList.add('cell-policy', 'arrows', isPath ? 'solid-arrow' : 'faded-arrow');
                    polDiv.innerHTML = formatArrows(pi[y][x]);
                    
                    polCell.appendChild(titleDiv);
                    polCell.appendChild(polDiv);
                } else {
                    const polDiv = document.createElement('div');
                    polDiv.classList.add('cell-policy', 'arrows', isPath ? 'solid-arrow' : 'faded-arrow');
                    polDiv.innerHTML = formatArrows(pi[y][x]);
                    polCell.appendChild(polDiv);
                }
            }
        }
    };

    const formatArrows = (piChars) => {
        if (!piChars || piChars.length === 0) return '';
        let svgContent = '';
        
        if (piChars.length > 1) {
            svgContent += `<circle cx="25" cy="25" r="3" fill="currentColor"/>`;
        }

        for (let char of piChars) {
            if (char === '↑') {
                svgContent += `
                    <line x1="25" y1="25" x2="25" y2="10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                    <polygon points="25,4 19,12 31,12" fill="currentColor"/>
                `;
            } else if (char === '↓') {
                svgContent += `
                    <line x1="25" y1="25" x2="25" y2="40" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                    <polygon points="25,46 19,38 31,38" fill="currentColor"/>
                `;
            } else if (char === '←') {
                svgContent += `
                    <line x1="25" y1="25" x2="10" y2="25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                    <polygon points="4,25 12,19 12,31" fill="currentColor"/>
                `;
            } else if (char === '→') {
                svgContent += `
                    <line x1="25" y1="25" x2="40" y2="25" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
                    <polygon points="46,25 38,19 38,31" fill="currentColor"/>
                `;
            }
        }
        
        return `<svg viewBox="0 0 50 50" width="80%" height="80%" style="display: block; color: inherit; margin: auto;">${svgContent}</svg>`;
    };

    const buildResultGrid = (container, n) => {
        container.innerHTML = '';
        container.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
        for (let r = 0; r < n; r++) {
            let y = n - 1 - r;
            for (let c = 0; c < n; c++) {
                let x = c;
                const cell = document.createElement('div');
                cell.classList.add('cell');
                cell.dataset.x = x;
                cell.dataset.y = y;
                container.appendChild(cell);
            }
        }
    };

    const buildAxes = (xAxisContainer, yAxisContainer, n) => {
        xAxisContainer.innerHTML = '';
        yAxisContainer.innerHTML = '';
        
        // X axis: 0 to n-1
        for (let x = 0; x < n; x++) {
            const label = document.createElement('div');
            label.classList.add('x-label');
            label.textContent = x;
            xAxisContainer.appendChild(label);
        }

        // Y axis: n-1 down to 0
        for (let r = 0; r < n; r++) {
            let y = n - 1 - r;
            const label = document.createElement('div');
            label.classList.add('y-label');
            label.textContent = y;
            yAxisContainer.appendChild(label);
        }
    };

    document.addEventListener('keydown', (e) => {
        // Space to skip Start/End and go to obstacles
        if (e.code === 'Space' && interactiveSection.style.display !== 'none') {
            if (state === 'SELECT_START') {
                 state = 'SELECT_END';
                 updateInstructions();
            } else if (state === 'SELECT_END') {
                 state = 'SELECT_OBSTACLES';
                 calculateBtn.disabled = false;
                 updateInstructions();
            }
        }
    });

    generateBtn.addEventListener('click', generateGrid);
    resetBtn.addEventListener('click', generateGrid);
    newRunBtn.addEventListener('click', generateGrid);
    calculateBtn.addEventListener('click', calculateValues);

    generateGrid();
});
