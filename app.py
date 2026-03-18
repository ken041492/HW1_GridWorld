import os
import random
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

ACTIONS = ['↑', '↓', '←', '→']
# Mapping coordinates: dx (column change), dy (row change, 0 is at bottom, positive is up)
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
    n = int(data.get('n', 7))
    start = data.get('start')  
    end = data.get('end')     
    obstacles = data.get('obstacles', [])

    # Using a set of tuples for fast collision boundary checking
    obs_set = {(obs['x'], obs['y']) for obs in obstacles}
    end_pos = (end['x'], end['y']) if end and end.get('x', -1) >= 0 else None

    # V matrix uses Cartesian coordinates: V[y][x]
    # y=0 is the bottom row visually, x=0 is the left column
    V = [[0.0 for _ in range(n)] for _ in range(n)]
    pi = [['' for _ in range(n)] for _ in range(n)]
    
    # 1. 隨機策略：初始策略 pi(s) 為每個格子隨機分配一個行動
    for y in range(n):
        for x in range(n):
            if (x, y) == end_pos or (x, y) in obs_set:
                continue
            pi[y][x] = random.choice(ACTIONS)
            
    # 如果有終點，設定終點價值並保持不變
    if end_pos:
        V[end_pos[1]][end_pos[0]] = 10.0
            
    gamma = 0.9
    theta = 1e-4
    
    # --- Algorithm 2: Value Iteration ---
    # 1. Initialise V(s) \in R, e.g. V(s) = 0
    # (Already initialized to 0 above)
    if end_pos:
        V[end_pos[1]][end_pos[0]] = 10.0 # Goal state value (absorbing)

    # 2. Loop until Delta < theta
    max_iters = 2000
    iters = 0
    while iters < max_iters:
        delta = 0
        new_V = [[V[y][x] for x in range(n)] for y in range(n)]
        
        # foreach s \in S do
        for y in range(n):
            for x in range(n):
                if (x, y) == end_pos or (x, y) in obs_set:
                    continue
                
                v = V[y][x]
                max_val = -float('inf')
                
                # V(s) <- max_a \sum_{s', r} p(s', r|s, a) [r + \gamma V(s')]
                # (Deterministic transitions: p(s', r|s, a) = 1 for the outcome)
                for act in ACTIONS:
                    dx, dy = ACTION_MAP[act]
                    next_x, next_y = x + dx, y + dy
                    
                    if next_x < 0 or next_x >= n or next_y < 0 or next_y >= n or (next_x, next_y) in obs_set:
                        # Bump into wall/obstacle
                        reward = -1
                        next_v = V[y][x] # Stay in same state s' = s
                    elif (next_x, next_y) == end_pos:
                        # Reach end goal
                        reward = 10
                        next_v = 0 # Terminal state has 0 future value
                    else:
                        # Normal move
                        reward = -0.1
                        next_v = V[next_y][next_x]
                        
                    val = reward + gamma * next_v
                    if val > max_val:
                        max_val = val
                        
                new_V[y][x] = max_val
                # \Delta <- max(\Delta, |v - V(s)|)
                delta = max(delta, abs(v - new_V[y][x]))
                
        V = new_V
        iters += 1
        if delta < theta:
            break

    # 3. Output: Deterministic policy \pi \approx \pi_*
    # \pi(s) = \argmax_a \sum_{s', r} p(...) [r + \gamma V(s')]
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
                    reward = -1
                    next_v = V[y][x]
                elif (next_x, next_y) == end_pos:
                    reward = 10
                    next_v = 0
                else:
                    reward = -0.1
                    next_v = V[next_y][next_x]
                    
                val = reward + gamma * next_v
                if val > best_val + 1e-6:
                    best_val = val
                    best_acts = [act]
                elif abs(val - best_val) <= 1e-6:
                    best_acts.append(act)
                    
            pi[y][x] = best_acts
        
    return jsonify({
        'V': V,
        'pi': pi,
        'iterations': iters
    })

if __name__ == '__main__':
    # Running directly with python app.py
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
