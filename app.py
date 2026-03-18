import os
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

ACTIONS = ['↑', '↓', '←', '→']
# dx, dy where dy is bottom-to-up
ACTION_MAP = {
    '↑': (0, 1),
    '↓': (0, -1),
    '←': (-1, 0),
    '→': (1, 0)
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/calculate', methods=['POST'])
def calculate():
    data = request.json
    n = int(data.get('n', 5))
    start = data.get('start')  
    end = data.get('end')     
    obstacles = data.get('obstacles', [])
    
    r_goal = float(data.get('r_goal', 10.0))
    r_obs = float(data.get('r_obs', -1.0))
    r_step = float(data.get('r_step', -0.1))
    gamma = float(data.get('gamma', 0.9))

    obs_set = {(obs['x'], obs['y']) for obs in obstacles}
    end_pos = (end['x'], end['y']) if end and end.get('x', -1) >= 0 else None
    start_pos = (start['x'], start['y']) if start and start.get('x', -1) >= 0 else None

    V = [[0.0 for _ in range(n)] for _ in range(n)]
    pi = [['' for _ in range(n)] for _ in range(n)]
    
    if end_pos:
        V[end_pos[1]][end_pos[0]] = r_goal 
            
    theta = 1e-4
    
    max_iters = 2000
    iters = 0
    # Value Iteration
    while iters < max_iters:
        delta = 0
        new_V = [[V[y][x] for x in range(n)] for y in range(n)]
        
        for y in range(n):
            for x in range(n):
                if (x, y) == end_pos or (x, y) in obs_set:
                    continue
                
                v = V[y][x]
                max_val = -float('inf')
                
                for act in ACTIONS:
                    dx, dy = ACTION_MAP[act]
                    next_x, next_y = x + dx, y + dy
                    
                    if next_x < 0 or next_x >= n or next_y < 0 or next_y >= n or (next_x, next_y) in obs_set:
                        reward = r_obs
                        next_v = V[y][x] 
                    elif (next_x, next_y) == end_pos:
                        reward = r_goal
                        next_v = 0 
                    else:
                        reward = r_step
                        next_v = V[next_y][next_x]
                        
                    val = reward + gamma * next_v
                    if val > max_val:
                        max_val = val
                        
                new_V[y][x] = max_val
                delta = max(delta, abs(v - new_V[y][x]))
                
        V = new_V
        iters += 1
        if delta < theta:
            break

    # Extract Policy
    for y in range(n):
        for x in range(n):
            if (x, y) == end_pos or (x, y) in obs_set:
                continue
                
            best_val = -float('inf')
            best_acts = []
            
            for act in ACTIONS:
                dx, dy = ACTION_MAP[act]
                next_x, next_y = x + dx, y + dy
                
                if next_x < 0 or next_x >= n or next_y < 0 or next_y >= n or (next_x, next_y) in obs_set:
                    reward = r_obs
                    next_v = V[y][x]
                elif (next_x, next_y) == end_pos:
                    reward = r_goal
                    next_v = 0
                else:
                    reward = r_step
                    next_v = V[next_y][next_x]
                    
                val = reward + gamma * next_v
                if val > best_val + 1e-6:
                    best_val = val
                    best_acts = [act]
                elif abs(val - best_val) <= 1e-6:
                    best_acts.append(act)
                    
            pi[y][x] = best_acts

    # Path Tracing
    optimal_path = []
    if start_pos and end_pos:
        curr_x, curr_y = start_pos
        visited = set()
        
        while (curr_x, curr_y) != end_pos:
            optimal_path.append({'x': curr_x, 'y': curr_y})
            visited.add((curr_x, curr_y))
            
            acts = pi[curr_y][curr_x]
            if not acts:
                break # stuck
            
            act = acts[0] # Pick the first optimal action
            dx, dy = ACTION_MAP[act]
            next_x, next_y = curr_x + dx, curr_y + dy
            
            if (next_x, next_y) in visited or (next_x, next_y) in obs_set or next_x < 0 or next_x >= n or next_y < 0 or next_y >= n:
                break # loop or blocked
                
            curr_x, curr_y = next_x, next_y
            
        if (curr_x, curr_y) == end_pos:
            optimal_path.append({'x': curr_x, 'y': curr_y})
            
    return jsonify({
        'V': V,
        'pi': pi,
        'optimal_path': optimal_path,
        'iterations': iters
    })

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
