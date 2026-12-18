function el(tag, className, text) {

    var node = document.createElement(tag);

    if (className) {

        node.className = className;

    }

    if (text !== undefined) {

        node.textContent = text;

    }

    return node;

}

function fill(template, values) {

    return template.replace(/\{(\w+)\}/g, function (match, key) {

        return values[key] === undefined ? match : values[key];

    });

}

// Config text marks bold as **like this**; every piece is a text node, so nothing becomes markup.
function appendRich(parent, text) {

    String(text).split("**").forEach(function (part, index) {

        if (part) {

            parent.appendChild(index % 2 ? el("strong", "", part) : document.createTextNode(part));

        }

    });

    return parent;

}

function plainText(text) {

    return String(text).split("**").join("");

}

// The peer name goes in as a text node inside <strong>, so a typed name can never become markup.
function promptWithName(template, name) {

    var prompt = el("p", "gensi-prompt");

    template.split("{name}").forEach(function (part, index) {

        if (index > 0) {

            prompt.appendChild(el("strong", "", name));

        }

        appendRich(prompt, part);

    });

    return prompt;

}

function makeButton(className, label, onClick) {

    var button = el("button", className, label);

    button.type = "button";
    button.addEventListener("click", onClick);

    return button;

}

// The gesture is followed on window, not just the node: on some Macs the node loses the
// pointerup, which used to leave the ghost stranded and the name never placed.
function bindDrag(root, node, slot, onDrop) {

    var drag = null;
    var justDragged = false;

    function boxAt(x, y) {

        var target = document.elementFromPoint(x, y);

        return target && target.closest ? target.closest("[data-box]") : null;

    }

    function highlight(box) {

        if (drag.over && drag.over !== box) {

            drag.over.classList.remove("gensi-box-over");

        }

        if (box) {

            box.classList.add("gensi-box-over");

        }

        drag.over = box;

    }

    function stop() {

        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", onCancel, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("blur", onCancel);

        var finished = drag;

        if (finished.ghost && finished.ghost.parentNode) {

            finished.ghost.parentNode.removeChild(finished.ghost);

        }

        if (finished.over) {

            finished.over.classList.remove("gensi-box-over");

        }

        try {

            node.releasePointerCapture(finished.pointerId);

        } catch (ignore) {}

        drag = null;

        return finished;

    }

    function drop(x, y) {

        var finished = stop();

        if (!finished.ghost) {

            return;

        }

        justDragged = true;

        var box = boxAt(x, y);

        if (box) {

            onDrop(slot, box.getAttribute("data-box"));

        }

    }

    function onMove(event) {

        if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) {

            return;

        }

        // A mouse with no button down means the release was missed: drop where it is.
        if (event.pointerType === "mouse" && event.buttons === 0) {

            drop(event.clientX, event.clientY);

            return;

        }

        var moved = Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y);

        if (!drag.ghost && moved < 6) {

            return;

        }

        if (!drag.ghost) {

            drag.ghost = node.cloneNode(true);
            drag.ghost.classList.add("gensi-ghost");
            drag.ghost.removeAttribute("id");
            root.appendChild(drag.ghost);

        }

        event.preventDefault();
        drag.ghost.style.left = event.clientX + "px";
        drag.ghost.style.top = event.clientY + "px";
        highlight(boxAt(event.clientX, event.clientY));

    }

    function onUp(event) {

        if (drag) {

            drop(event.clientX, event.clientY);

        }

    }

    function onCancel() {

        if (drag) {

            stop();

        }

    }

    node.draggable = false;

    node.addEventListener("dragstart", function (event) {

        event.preventDefault();

    });

    node.addEventListener("pointerdown", function (event) {

        if (event.button !== 0) {

            return;

        }

        if (drag) {

            stop();

        }

        // Stops the browser starting a text selection or native drag from the mouse.
        if (event.pointerType === "mouse") {

            event.preventDefault();

        }

        drag = {

            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId,
            ghost: null,
            over: null

        };

        justDragged = false;

        try {

            node.setPointerCapture(event.pointerId);

        } catch (ignore) {}

        window.addEventListener("pointermove", onMove, true);
        window.addEventListener("pointerup", onUp, true);
        window.addEventListener("pointercancel", onCancel, true);
        window.addEventListener("mouseup", onUp, true);
        window.addEventListener("blur", onCancel);

    });

    return function wasDragged() {

        var dragged = justDragged;

        justDragged = false;

        return dragged;

    };

}

var QUESTION_TYPES = {

    dragBoxes: {

        steps: function (question) {

            return [{

                question: question

            }];

        },

        isComplete: function (app, step) {

            return app.everyPeerAnswered(step.question, step.peers);

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);

            function place(slot, value) {

                if (value === "") {

                    delete answers[slot];

                } else {

                    answers[slot] = Number(value);

                }

                app.selectedSlot = null;
                app.render();

            }

            function addNodes(container, value) {

                step.peers.forEach(function (peer) {

                    var current = answers[peer.slot] === undefined ? "" : String(answers[peer.slot]);

                    if (current !== String(value)) {

                        return;

                    }

                    var node = makeButton("gensi-node", peer.name, function (event) {

                        event.stopPropagation();

                        if (wasDragged()) {

                            return;

                        }

                        app.selectedSlot = app.selectedSlot === peer.slot ? null : peer.slot;
                        app.render();

                    });

                    var wasDragged = bindDrag(app.root, node, peer.slot, place);

                    if (app.selectedSlot === peer.slot) {

                        node.classList.add("gensi-node-active");

                    }

                    container.appendChild(node);

                });

            }

            function makeBox(className, label, value) {

                var box = el("div", className);
                var title = makeButton("gensi-box-title", label, function () {

                    if (app.selectedSlot !== null) {

                        place(app.selectedSlot, String(value));

                    }

                });

                var nodes = el("div", "gensi-box-nodes");

                box.setAttribute("data-box", String(value));
                box.addEventListener("click", function () {

                    if (app.selectedSlot !== null) {

                        place(app.selectedSlot, String(value));

                    }

                });

                box.appendChild(title);
                box.appendChild(nodes);
                addNodes(nodes, value);

                return box;

            }

            body.appendChild(makeBox("gensi-box gensi-pool", app.text.unplaced, ""));

            var grid = el("div", "gensi-box-grid");

            step.question.options.forEach(function (option) {

                grid.appendChild(makeBox("gensi-box", option.label, option.value));

            });

            body.appendChild(grid);

        }

    },

    choice: {

        steps: function (question, peers) {

            return peers.map(function (peer) {

                return {

                    question: question,
                    focus: peer

                };

            });

        },

        isComplete: function (app, step) {

            return app.answersFor(step.question)[step.focus.slot] !== undefined;

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var list = el("div", "gensi-choices");

            body.appendChild(el("div", "gensi-node gensi-node-focus", step.focus.name));

            step.question.options.forEach(function (option) {

                var button = makeButton("gensi-choice", option.label, function () {

                    answers[step.focus.slot] = option.value;
                    app.advance();

                });

                if (answers[step.focus.slot] === option.value) {

                    button.classList.add("gensi-choice-active");

                }

                list.appendChild(button);

            });

            body.appendChild(list);

        }

    },

    clickSelect: {

        steps: function (question) {

            return [{

                question: question

            }];

        },

        isComplete: function () {

            return true;

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var list = el("div", "gensi-node-list");

            step.peers.forEach(function (peer) {

                var node = makeButton("gensi-node", peer.name, function () {

                    answers[peer.slot] = !answers[peer.slot];
                    node.classList.toggle("gensi-node-active", answers[peer.slot]);
                    node.setAttribute("aria-pressed", String(answers[peer.slot]));

                });

                node.classList.toggle("gensi-node-active", Boolean(answers[peer.slot]));
                node.setAttribute("aria-pressed", String(Boolean(answers[peer.slot])));
                list.appendChild(node);

            });

            body.appendChild(list);

        }

    },

    ties: {

        // The last peer needs no step: every pair is already covered by earlier ones.
        steps: function (question, peers) {

            return peers.slice(0, -1).map(function (peer) {

                return {

                    question: question,
                    focus: peer

                };

            });

        },

        isComplete: function () {

            return true;

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var peers = step.peers;
            var stage = el("div", "gensi-network");
            var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            var positions = {};

            svg.setAttribute("viewBox", "0 0 100 100");
            svg.setAttribute("preserveAspectRatio", "none");
            svg.setAttribute("aria-hidden", "true");

            peers.forEach(function (peer, index) {

                var angle = (2 * Math.PI * index) / peers.length - Math.PI / 2;

                positions[peer.slot] = {

                    x: 50 + 40 * Math.cos(angle),
                    y: 50 + 40 * Math.sin(angle)

                };

            });

            function drawLines() {

                svg.textContent = "";

                peers.forEach(function (peer, index) {

                    peers.slice(index + 1).forEach(function (other) {

                        if (!answers[tieKey(peer.slot, other.slot)]) {

                            return;

                        }

                        var line = document.createElementNS("http://www.w3.org/2000/svg", "line");

                        line.setAttribute("x1", positions[peer.slot].x);
                        line.setAttribute("y1", positions[peer.slot].y);
                        line.setAttribute("x2", positions[other.slot].x);
                        line.setAttribute("y2", positions[other.slot].y);
                        line.setAttribute("vector-effect", "non-scaling-stroke");
                        svg.appendChild(line);

                    });

                });

            }

            stage.appendChild(svg);

            peers.forEach(function (peer) {

                var isFocus = peer.slot === step.focus.slot;
                var key = tieKey(peer.slot, step.focus.slot);

                var node = makeButton("gensi-node gensi-node-placed", peer.name, function () {

                    if (isFocus) {

                        return;

                    }

                    answers[key] = !answers[key];
                    node.classList.toggle("gensi-node-active", answers[key]);
                    node.setAttribute("aria-pressed", String(answers[key]));
                    drawLines();

                });

                node.style.left = positions[peer.slot].x + "%";
                node.style.top = positions[peer.slot].y + "%";

                if (isFocus) {

                    node.classList.add("gensi-node-focus");
                    node.disabled = true;

                } else {

                    node.classList.toggle("gensi-node-active", Boolean(answers[key]));
                    node.setAttribute("aria-pressed", String(Boolean(answers[key])));

                }

                stage.appendChild(node);

            });

            drawLines();
            body.appendChild(stage);

        }

    },

    checkboxes: {

        steps: function (question, peers) {

            return peers.map(function (peer) {

                return {

                    question: question,
                    focus: peer

                };

            });

        },

        isComplete: function (app, step) {

            var answer = app.answersFor(step.question)[step.focus.slot];

            return Boolean(answer && answer.selected.length);

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var list = el("div", "gensi-choices");

            if (!answers[step.focus.slot]) {

                answers[step.focus.slot] = {

                    selected: [],
                    text: ""

                };

            }

            var answer = answers[step.focus.slot];

            body.appendChild(el("div", "gensi-node gensi-node-focus", step.focus.name));

            step.question.options.forEach(function (option) {

                var input = option.textEntry ? makeTextInput(answer.text, 100) : null;

                var button = makeButton("gensi-choice", option.label, function () {

                    var position = answer.selected.indexOf(option.value);

                    if (position === -1) {

                        answer.selected.push(option.value);

                    } else {

                        answer.selected.splice(position, 1);

                    }

                    showState();

                });

                function showState() {

                    var checked = answer.selected.indexOf(option.value) !== -1;

                    button.classList.toggle("gensi-choice-active", checked);
                    button.setAttribute("aria-pressed", String(checked));

                    if (input) {

                        input.hidden = !checked;

                    }

                }

                list.appendChild(button);

                if (input) {

                    input.setAttribute("aria-label", option.label);
                    input.addEventListener("input", function () {

                        answer.text = input.value;

                    });

                    list.appendChild(input);

                }

                showState();

            });

            body.appendChild(list);

        }

    },

    grid: {

        steps: function (question, peers) {

            return peers.map(function (peer) {

                return {

                    question: question,
                    focus: peer

                };

            });

        },

        isComplete: function (app, step) {

            var answer = app.answersFor(step.question)[step.focus.slot];

            return Boolean(answer) && step.question.rows.every(function (row) {

                return answer[row.value] !== undefined;

            });

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var options = step.question.options;
            var table = el("div", "gensi-grid");

            table.style.setProperty("--gensi-grid-columns", String(options.length));
            table.setAttribute("role", "group");

            body.appendChild(el("div", "gensi-node gensi-node-focus", step.focus.name));

            step.question.rows.forEach(function (row) {

                var line = el("div", "gensi-grid-row");
                var cells = el("div", "gensi-grid-cells");
                var buttons = [];

                cells.setAttribute("role", "radiogroup");
                cells.setAttribute("aria-label", row.label);

                function showState() {

                    var answer = answers[step.focus.slot] || {};

                    buttons.forEach(function (button, index) {

                        var checked = answer[row.value] === options[index].value;

                        button.classList.toggle("gensi-choice-active", checked);
                        button.setAttribute("aria-checked", String(checked));

                    });

                }

                options.forEach(function (option) {

                    var button = makeButton("gensi-choice gensi-grid-cell", option.label, function () {

                        if (!answers[step.focus.slot]) {

                            answers[step.focus.slot] = {};

                        }

                        answers[step.focus.slot][row.value] = option.value;
                        showState();

                    });

                    button.setAttribute("role", "radio");
                    buttons.push(button);
                    cells.appendChild(button);

                });

                line.appendChild(el("span", "gensi-grid-label", row.label));
                line.appendChild(cells);
                table.appendChild(line);
                showState();

            });

            body.appendChild(table);

        }

    },

    text: {

        steps: function (question, peers) {

            return peers.map(function (peer) {

                return {

                    question: question,
                    focus: peer

                };

            });

        },

        isComplete: function (app, step) {

            return app.answersFor(step.question)[step.focus.slot] !== undefined;

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var input = makeTextInput(answers[step.focus.slot] || "", step.question.maxLength || 100);

            input.setAttribute("aria-label", plainText(step.question.prompt).replace("{name}", step.focus.name));

            input.addEventListener("input", function () {

                if (input.value.trim()) {

                    answers[step.focus.slot] = input.value.trim();

                } else {

                    delete answers[step.focus.slot];

                }

            });

            input.addEventListener("keydown", function (event) {

                if (event.key === "Enter") {

                    event.preventDefault();
                    app.submit();

                }

            });

            body.appendChild(el("div", "gensi-node gensi-node-focus", step.focus.name));
            body.appendChild(input);

        }

    },

    number: {

        steps: function (question) {

            return [{

                question: question

            }];

        },

        isComplete: function (app, step) {

            return app.everyPeerAnswered(step.question, step.peers);

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var list = el("div", "gensi-name-list");

            step.peers.forEach(function (peer) {

                var row = el("label", "gensi-name-row");
                var input = makeTextInput(answers[peer.slot] === undefined ? "" : String(answers[peer.slot]), 3);
                var hint = el("span", "gensi-name-hint");

                input.inputMode = "numeric";

                input.addEventListener("input", function () {

                    var value = input.value.trim();
                    var valid = /^\d+$/.test(value) && Number(value) >= step.question.min && Number(value) <= step.question.max;

                    if (valid) {

                        answers[peer.slot] = Number(value);

                    } else {

                        delete answers[peer.slot];

                    }

                    hint.textContent = value && !valid ? fill(app.text.numberHint, {

                        min: step.question.min,
                        max: step.question.max

                    }) : "";

                });

                row.appendChild(el("span", "gensi-name-label", peer.name));
                row.appendChild(input);
                row.appendChild(hint);
                list.appendChild(row);

            });

            body.appendChild(list);

        }

    },

    textarea: {

        steps: function (question) {

            return [{

                question: question

            }];

        },

        isComplete: function (app, step) {

            return Boolean(app.answersFor(step.question).value);

        },

        render: function (app, step, body) {

            var answers = app.answersFor(step.question);
            var input = makeTextInput(answers.value || "", step.question.maxLength || 2000, true);

            input.setAttribute("aria-label", plainText(step.question.prompt));
            input.addEventListener("input", function () {

                answers.value = input.value.trim();

            });

            body.appendChild(input);

        }

    },

    info: {

        steps: function (question) {

            return [{

                question: question

            }];

        },

        isComplete: function () {

            return true;

        },

        secondsLeft: function (app, step) {

            var started = app.firstShown(step.question);

            return Math.max(0, Math.ceil((started + 1000 * (step.question.minSeconds || 0) - Date.now()) / 1000));

        },

        render: function (app, step, body) {

            var list = el("ul", "gensi-bullets");

            (step.question.bullets || []).forEach(function (line) {

                list.appendChild(appendRich(el("li"), line));

            });

            body.appendChild(list);

        }

    }

};

// No name attribute and autofill/spellcheck off: nothing here can be serialized or sent.
function makeTextInput(value, maxLength, multiline) {

    var input = el(multiline ? "textarea" : "input", "gensi-name-input");

    if (multiline) {

        input.rows = 8;

    } else {

        input.type = "text";

    }

    input.value = value;
    input.maxLength = maxLength;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("data-lpignore", "true");
    input.setAttribute("data-1p-ignore", "true");

    return input;

}

function createApp(root, config, onFinish, external) {

    var text = config.text;

    var state = {

        slots: [],
        peers: [],
        answers: {},
        confirmedPairs: [],
        external: external || {}

    };

    var stepIndex = 0;
    var shownAt = {};
    var ticker = null;

    var app = {

        root: root,
        text: text,
        selectedSlot: null,

        answersFor: function (question) {

            if (!state.answers[question.id]) {

                state.answers[question.id] = {};

            }

            return state.answers[question.id];

        },

        everyPeerAnswered: function (question, peers) {

            var answers = app.answersFor(question);

            return peers.every(function (peer) {

                return answers[peer.slot] !== undefined;

            });

        },

        // A reading hold runs once; coming back to the page later does not restart it.
        firstShown: function (question) {

            if (!shownAt[question.id]) {

                shownAt[question.id] = Date.now();

            }

            return shownAt[question.id];

        },

        advance: function () {

            goTo(stepIndex + 1);

        },

        submit: function () {

            next();

        },

        render: render

    };

    for (var i = 0; i < config.maxPeers; i++) {

        state.slots.push("");

    }

    function steps() {

        var list = [{

            names: true

        }];

        // Recomputed on every render, so a changed answer adds or drops later follow-up pages.
        config.questions.forEach(function (question) {

            var peers = eligiblePeers(config, state, question);

            if (question.type !== "info" && peers.length === 0) {

                return;

            }

            QUESTION_TYPES[question.type].steps(question, peers).forEach(function (step) {

                step.peers = peers;
                list.push(step);

            });

        });

        return list;

    }

    function typedPeers() {

        var peers = [];

        state.slots.forEach(function (name, slot) {

            if (name.trim()) {

                peers.push({

                    slot: slot,
                    name: name.trim()

                });

            }

        });

        return peers;

    }

    function showDialog(message, buttons) {

        var overlay = el("div", "gensi-dialog-overlay");
        var dialog = el("div", "gensi-dialog");
        var actions = el("div", "gensi-actions");

        dialog.setAttribute("role", "alertdialog");
        dialog.setAttribute("aria-modal", "true");
        dialog.appendChild(el("p", "", message));

        buttons.forEach(function (spec) {

            actions.appendChild(makeButton(spec.primary ? "gensi-button gensi-button-primary" : "gensi-button", spec.label, function () {

                overlay.parentNode.removeChild(overlay);

                if (spec.onClick) {

                    spec.onClick();

                }

            }));

        });

        dialog.appendChild(actions);
        overlay.appendChild(dialog);
        root.appendChild(overlay);
        actions.firstChild.focus();

    }

    function acknowledge(message) {

        showDialog(message, [{

            label: text.ok,
            primary: true

        }]);

    }

    // A changed name is a different person, so their earlier answers must not carry over.
    function commitPeers(peers, confirmedPairs) {

        var previous = {};

        state.peers.forEach(function (peer) {

            previous[peer.slot] = normalizeName(peer.name);

        });

        var kept = {};

        peers.forEach(function (peer) {

            kept[peer.slot] = previous[peer.slot] === normalizeName(peer.name);

        });

        config.questions.forEach(function (question) {

            var answers = state.answers[question.id] || {};

            if (STORAGE_KINDS[question.type] === "single") {

                return;

            }

            Object.keys(answers).forEach(function (key) {

                var stillValid = String(key).split("-").every(function (slot) {

                    return kept[slot];

                });

                if (!stillValid) {

                    delete answers[key];

                }

            });

        });

        state.peers = peers;
        state.confirmedPairs = confirmedPairs;

        goTo(1);

    }

    function checkDuplicates(peers) {

        var pairs = findDuplicatePairs(peers);

        if (pairs.length === 0) {

            commitPeers(peers, []);

            return;

        }

        var repeated = peers.filter(function (peer) {

            return peer.slot === pairs[0][0];

        })[0];

        var message = fill(text.duplicateMessage, {

            name: repeated.name

        });

        showDialog(message, [

            {

                label: text.duplicateEdit,
                primary: true

            },

            {

                label: text.duplicateKeep,
                onClick: function () {

                    commitPeers(peers, pairs);

                }

            }

        ]);

    }

    function submitNames() {

        var peers = typedPeers();

        if (peers.length === 0) {

            acknowledge(text.noPeers);

            return;

        }

        if (peers.length >= config.minPeers) {

            checkDuplicates(peers);

            return;

        }

        if (config.requireMinPeers) {

            acknowledge(fill(text.fewPeersBlocked, {

                min: config.minPeers

            }));

            return;

        }

        var message = fill(text.fewPeersMessage, {

            count: peers.length,
            min: config.minPeers

        });

        showDialog(message, [

            {

                label: text.fewPeersEdit,
                primary: true

            },

            {

                label: text.fewPeersContinue,
                onClick: function () {

                    checkDuplicates(peers);

                }

            }

        ]);

    }

    function finish() {

        var record = buildRecord(config, state);

        clearInterval(ticker);
        state.slots = [];
        state.peers = [];
        root.textContent = "";

        onFinish(record);

    }

    function secondsLeft(step) {

        var type = !step.names && QUESTION_TYPES[step.question.type];

        return type && type.secondsLeft ? type.secondsLeft(app, step) : 0;

    }

    function goTo(index) {

        if (index >= steps().length) {

            finish();

            return;

        }

        stepIndex = index;
        app.selectedSlot = null;
        render();

    }

    function next() {

        var step = steps()[stepIndex];

        if (step.names) {

            submitNames();

            return;

        }

        if (secondsLeft(step) > 0) {

            return;

        }

        if (QUESTION_TYPES[step.question.type].isComplete(app, step)) {

            app.advance();

            return;

        }

        if (config.requireAnswers) {

            acknowledge(text.incompleteBlocked);

            return;

        }

        showDialog(text.incompleteMessage, [

            {

                label: text.incompleteEdit,
                primary: true

            },

            {

                label: text.incompleteContinue,
                onClick: app.advance

            }

        ]);

    }

    function renderNames(body) {

        var list = el("div", "gensi-name-list");
        var inputs = [];
        var hints = [];

        function refreshHints() {

            var repeated = {};

            findDuplicatePairs(typedPeers()).forEach(function (pair) {

                repeated[pair[0]] = true;
                repeated[pair[1]] = true;

            });

            hints.forEach(function (hint, slot) {

                hint.textContent = repeated[slot] ? text.duplicateHint : "";

            });

        }

        state.slots.forEach(function (name, slot) {

            var row = el("label", "gensi-name-row");
            var input = makeTextInput(name, config.maxNameLength);
            var hint = el("span", "gensi-name-hint");

            input.placeholder = text.namePlaceholder;
            input.setAttribute("autocapitalize", "words");

            input.addEventListener("input", function () {

                state.slots[slot] = input.value;
                refreshHints();

            });

            input.addEventListener("keydown", function (event) {

                if (event.key !== "Enter") {

                    return;

                }

                event.preventDefault();

                if (inputs[slot + 1]) {

                    inputs[slot + 1].focus();

                } else {

                    next();

                }

            });

            inputs.push(input);
            hints.push(hint);

            var label = fill(text.peerLabel, {

                n: slot + 1

            });

            row.appendChild(el("span", "gensi-name-label", label));
            row.appendChild(input);
            row.appendChild(hint);
            list.appendChild(row);

        });

        var notes = el("ul", "gensi-bullets");

        text.namesNotes.forEach(function (line) {

            notes.appendChild(appendRich(el("li"), line));

        });

        body.appendChild(el("p", "gensi-privacy", text.namesInstruction));
        body.appendChild(notes);
        body.appendChild(list);
        refreshHints();

    }

    function render() {

        var list = steps();
        var step = list[stepIndex];

        root.textContent = "";

        var panel = el("div", "gensi-panel");
        var progress = el("div", "gensi-progress");
        var bar = el("div", "gensi-progress-bar");
        var body = el("div", "gensi-body");
        var footer = el("div", "gensi-actions gensi-footer");

        // The step total is unknown until names are in, so the names page shows a fixed start.
        bar.style.width = step.names ? "5%" : Math.round((100 * (stepIndex + 1)) / list.length) + "%";
        progress.appendChild(bar);
        panel.appendChild(progress);

        if (step.names) {

            panel.appendChild(el("h1", "gensi-title", text.namesTitle));
            var intro = fill(text.namesPrompt, {

                min: config.minPeers,
            max: config.maxPeers

            });

            panel.appendChild(el("p", "gensi-prompt", intro));
            renderNames(body);

        } else {

            if (step.question.title) {

                panel.appendChild(el("h1", "gensi-title", step.question.title));

            }

            panel.appendChild(promptWithName(step.question.prompt, step.focus ? step.focus.name : ""));

            if (step.question.type === "dragBoxes") {

                panel.appendChild(el("p", "gensi-hint", text.dragHint));

            }

            QUESTION_TYPES[step.question.type].render(app, step, body);

        }

        panel.appendChild(body);

        if (stepIndex > 0) {

            footer.appendChild(makeButton("gensi-button", text.back, function () {

                goTo(stepIndex - 1);

            }));

        }

        var isLast = stepIndex === list.length - 1 && !step.names;
        var nextLabel = isLast ? text.finish : text.next;
        var nextButton = makeButton("gensi-button gensi-button-primary", nextLabel, next);

        // Only the button updates while the hold counts down, so the page never jumps mid-read.
        function showHold() {

            var left = secondsLeft(step);

            nextButton.disabled = left > 0;
            nextButton.textContent = left > 0 ? fill(text.waitLabel, {

                next: nextLabel,
                seconds: left

            }) : nextLabel;

            if (left === 0) {

                clearInterval(ticker);

            }

        }

        clearInterval(ticker);
        showHold();

        if (nextButton.disabled) {

            ticker = setInterval(showHold, 250);

        }

        footer.appendChild(nextButton);
        panel.appendChild(footer);
        root.appendChild(panel);
        root.scrollTop = 0;

    }

    render();

}
